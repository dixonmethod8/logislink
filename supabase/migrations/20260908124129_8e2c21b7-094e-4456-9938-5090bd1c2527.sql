
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS sms_to text,
  ADD COLUMN IF NOT EXISTS sms_status text NOT NULL DEFAULT 'skipped',
  ADD COLUMN IF NOT EXISTS sms_error text,
  ADD COLUMN IF NOT EXISTS sent_at timestamptz;

CREATE TABLE IF NOT EXISTS public.shipment_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL UNIQUE REFERENCES public.shipments(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES auth.users(id),
  transporter_id uuid REFERENCES auth.users(id),
  company_id uuid REFERENCES public.companies(id),
  reference text NOT NULL,
  distance_km numeric,
  price_tzs numeric NOT NULL,
  cargo_description text,
  terms text NOT NULL,
  customer_name text,
  customer_signature text,
  customer_signed_at timestamptz,
  transporter_name text,
  transporter_signature text,
  transporter_signed_at timestamptz,
  status text NOT NULL DEFAULT 'draft',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.shipment_contracts TO authenticated;
GRANT ALL ON public.shipment_contracts TO service_role;
ALTER TABLE public.shipment_contracts ENABLE ROW LEVEL SECURITY;

CREATE POLICY contracts_select ON public.shipment_contracts FOR SELECT TO authenticated
  USING (customer_id = auth.uid() OR transporter_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY contracts_insert ON public.shipment_contracts FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.uid() OR transporter_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY contracts_update ON public.shipment_contracts FOR UPDATE TO authenticated
  USING (customer_id = auth.uid() OR transporter_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (true);

CREATE TRIGGER shipment_contracts_updated BEFORE UPDATE ON public.shipment_contracts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.push_notification(_user_id uuid, _kind text, _title text, _body text, _link text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _phone text;
BEGIN
  IF _user_id IS NULL THEN RETURN; END IF;
  SELECT phone INTO _phone FROM public.profiles WHERE id = _user_id;
  INSERT INTO public.notifications (user_id, kind, title, body, link, sms_to, sms_status)
  VALUES (_user_id, _kind, _title, _body, _link, _phone,
          CASE WHEN _phone IS NULL OR length(_phone) < 9 THEN 'skipped' ELSE 'queued' END);
END; $$;

CREATE OR REPLACE FUNCTION public.notify_quote_accepted()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _ref text;
BEGIN
  IF NEW.status = 'accepted' AND OLD.status IS DISTINCT FROM 'accepted' THEN
    SELECT reference INTO _ref FROM public.shipments WHERE id = NEW.shipment_id;
    PERFORM public.push_notification(NEW.driver_id, 'quote_accepted', 'Quote accepted',
      'Your quote for ' || COALESCE(_ref,'a shipment') || ' was accepted. Please confirm pickup.',
      '/shipments/' || NEW.shipment_id);
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS quotes_notify_accepted ON public.quotes;
CREATE TRIGGER quotes_notify_accepted AFTER UPDATE ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.notify_quote_accepted();

CREATE OR REPLACE FUNCTION public.notify_payment_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _ref text; _driver uuid;
BEGIN
  IF NEW.status = 'paid' AND OLD.status IS DISTINCT FROM 'paid' THEN
    SELECT reference, driver_id INTO _ref, _driver FROM public.shipments WHERE id = NEW.shipment_id;
    PERFORM public.push_notification(NEW.customer_id, 'payment_confirmed', 'Payment confirmed',
      'We received your payment for ' || COALESCE(_ref,'your shipment') || '.', '/shipments/' || NEW.shipment_id);
    PERFORM public.push_notification(_driver, 'payment_confirmed', 'Customer payment confirmed',
      'Payment for ' || COALESCE(_ref,'the shipment') || ' has cleared.', '/shipments/' || NEW.shipment_id);
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS payments_notify_status ON public.payments;
CREATE TRIGGER payments_notify_status AFTER UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.notify_payment_status();

CREATE OR REPLACE FUNCTION public.notify_shipment_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _title text; _body text;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'assigned' THEN
      _title := 'Transporter assigned'; _body := 'A transporter is assigned to ' || NEW.reference || '.';
    ELSIF NEW.status = 'picked_up' THEN
      _title := 'Pickup started'; _body := 'Your cargo for ' || NEW.reference || ' has been picked up.';
    ELSIF NEW.status = 'in_transit' THEN
      _title := 'In transit'; _body := NEW.reference || ' is now on the road. Track it live.';
    ELSIF NEW.status = 'delivered' THEN
      _title := 'Delivered'; _body := NEW.reference || ' has been delivered. Please rate your transporter.';
    ELSIF NEW.status = 'cancelled' THEN
      _title := 'Shipment cancelled'; _body := NEW.reference || ' was cancelled.';
    ELSE
      RETURN NEW;
    END IF;
    PERFORM public.push_notification(NEW.customer_id, 'shipment_' || NEW.status, _title, _body, '/shipments/' || NEW.id);
    PERFORM public.push_notification(NEW.driver_id, 'shipment_' || NEW.status, _title, _body, '/shipments/' || NEW.id);
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS shipments_notify_status ON public.shipments;
CREATE TRIGGER shipments_notify_status AFTER UPDATE ON public.shipments
  FOR EACH ROW EXECUTE FUNCTION public.notify_shipment_status();
