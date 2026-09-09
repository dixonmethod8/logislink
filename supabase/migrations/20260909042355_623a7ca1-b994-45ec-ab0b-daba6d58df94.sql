
ALTER TABLE public.shipments
  ADD COLUMN IF NOT EXISTS tracking_code text,
  ADD COLUMN IF NOT EXISTS multi_leg boolean NOT NULL DEFAULT false;

UPDATE public.shipments SET tracking_code = 'LL' || upper(substr(replace(id::text,'-',''),1,10)) || 'TZ'
  WHERE tracking_code IS NULL;

ALTER TABLE public.shipments
  ALTER COLUMN tracking_code SET DEFAULT 'LL' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)) || 'TZ';
ALTER TABLE public.shipments ALTER COLUMN tracking_code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS shipments_tracking_code_key ON public.shipments(tracking_code);

CREATE TABLE IF NOT EXISTS public.shipment_legs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  sequence integer NOT NULL,
  title text,
  mode text NOT NULL DEFAULT 'road',
  transporter_id uuid REFERENCES auth.users(id),
  company_id uuid REFERENCES public.companies(id),
  vehicle_id uuid REFERENCES public.vehicles(id),
  from_label text NOT NULL,
  from_lat double precision,
  from_lng double precision,
  to_label text NOT NULL,
  to_lat double precision,
  to_lng double precision,
  distance_km numeric,
  price_tzs numeric,
  handover_code text NOT NULL DEFAULT upper(substr(replace(gen_random_uuid()::text,'-',''),1,6)),
  status text NOT NULL DEFAULT 'pending',
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shipment_id, sequence)
);

CREATE TABLE IF NOT EXISTS public.handover_scans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  leg_id uuid REFERENCES public.shipment_legs(id) ON DELETE SET NULL,
  scanned_by uuid REFERENCES auth.users(id),
  scan_type text NOT NULL,
  code text,
  lat double precision,
  lng double precision,
  device_label text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.shipment_legs TO authenticated;
GRANT ALL ON public.shipment_legs TO service_role;
GRANT SELECT, INSERT ON public.handover_scans TO authenticated;
GRANT ALL ON public.handover_scans TO service_role;

CREATE OR REPLACE FUNCTION public.is_shipment_party(_shipment_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.shipments s
    WHERE s.id = _shipment_id AND (s.customer_id = _user_id OR s.driver_id = _user_id)
  ) OR EXISTS (
    SELECT 1 FROM public.shipment_legs l
    WHERE l.shipment_id = _shipment_id AND l.transporter_id = _user_id
  );
$$;
REVOKE ALL ON FUNCTION public.is_shipment_party(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_shipment_party(uuid, uuid) TO authenticated;

ALTER TABLE public.shipment_legs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.handover_scans ENABLE ROW LEVEL SECURITY;

CREATE POLICY legs_select ON public.shipment_legs FOR SELECT TO authenticated
  USING (public.is_shipment_party(shipment_id, auth.uid()) OR has_role(auth.uid(), 'admin'::app_role)
         OR (transporter_id IS NULL AND (has_role(auth.uid(), 'driver'::app_role) OR has_role(auth.uid(), 'company'::app_role))));
CREATE POLICY legs_insert ON public.shipment_legs FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.shipments s WHERE s.id = shipment_id AND s.customer_id = auth.uid())
              OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY legs_update ON public.shipment_legs FOR UPDATE TO authenticated
  USING (public.is_shipment_party(shipment_id, auth.uid()) OR transporter_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role)
         OR (transporter_id IS NULL AND (has_role(auth.uid(), 'driver'::app_role) OR has_role(auth.uid(), 'company'::app_role))))
  WITH CHECK (true);

CREATE POLICY scans_select ON public.handover_scans FOR SELECT TO authenticated
  USING (public.is_shipment_party(shipment_id, auth.uid()) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY scans_insert ON public.handover_scans FOR INSERT TO authenticated
  WITH CHECK (scanned_by = auth.uid()
              AND (public.is_shipment_party(shipment_id, auth.uid()) OR has_role(auth.uid(), 'admin'::app_role)));

CREATE TRIGGER shipment_legs_updated BEFORE UPDATE ON public.shipment_legs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.apply_handover_scan()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _shipment public.shipments%ROWTYPE;
  _leg public.shipment_legs%ROWTYPE;
  _next public.shipment_legs%ROWTYPE;
  _label text;
  _new_status shipment_status;
BEGIN
  SELECT * INTO _shipment FROM public.shipments WHERE id = NEW.shipment_id;
  IF NEW.leg_id IS NOT NULL THEN
    SELECT * INTO _leg FROM public.shipment_legs WHERE id = NEW.leg_id;
  END IF;

  IF NEW.scan_type = 'pickup' THEN
    _label := 'Collected from sender';
    _new_status := 'picked_up';
    UPDATE public.shipment_legs SET status = 'in_progress', started_at = now() WHERE id = NEW.leg_id;
  ELSIF NEW.scan_type = 'handover' THEN
    _label := 'Handed over to the next transporter';
    _new_status := 'in_transit';
    UPDATE public.shipment_legs SET status = 'completed', completed_at = now() WHERE id = NEW.leg_id;
    IF _leg.id IS NOT NULL THEN
      SELECT * INTO _next FROM public.shipment_legs
        WHERE shipment_id = NEW.shipment_id AND sequence > _leg.sequence
        ORDER BY sequence LIMIT 1;
      IF _next.id IS NOT NULL THEN
        UPDATE public.shipment_legs SET status = 'in_progress', started_at = now() WHERE id = _next.id;
        PERFORM public.push_notification(_next.transporter_id, 'leg_started', 'Cargo handed to you',
          'You now hold ' || _shipment.tracking_code || '. Scan again at your handover point.',
          '/shipments/' || _shipment.id);
      END IF;
    END IF;
  ELSIF NEW.scan_type = 'delivery' THEN
    _label := 'Delivered to recipient';
    _new_status := 'delivered';
    UPDATE public.shipment_legs SET status = 'completed', completed_at = now() WHERE id = NEW.leg_id;
  ELSE
    _label := COALESCE(NEW.note, 'Checkpoint scan');
    _new_status := NULL;
  END IF;

  INSERT INTO public.tracking_events (shipment_id, driver_id, lat, lng, status, note)
  VALUES (NEW.shipment_id, NEW.scanned_by, NEW.lat, NEW.lng, _new_status, _label);

  IF _new_status IS NOT NULL AND _shipment.status IS DISTINCT FROM _new_status THEN
    UPDATE public.shipments SET status = _new_status WHERE id = NEW.shipment_id;
  ELSE
    PERFORM public.push_notification(_shipment.customer_id, 'scan', 'Tracking update',
      _label || ' — ' || _shipment.tracking_code, '/shipments/' || _shipment.id);
  END IF;

  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.apply_handover_scan() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS handover_scans_apply ON public.handover_scans;
CREATE TRIGGER handover_scans_apply AFTER INSERT ON public.handover_scans
  FOR EACH ROW EXECUTE FUNCTION public.apply_handover_scan();
