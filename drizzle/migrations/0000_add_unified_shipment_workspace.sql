ALTER TABLE public.shipments
  ADD COLUMN IF NOT EXISTS journey_type text NOT NULL DEFAULT 'domestic',
  ADD COLUMN IF NOT EXISTS transport_state text NOT NULL DEFAULT 'planning',
  ADD COLUMN IF NOT EXISTS documents_state text NOT NULL DEFAULT 'not_started',
  ADD COLUMN IF NOT EXISTS payment_state text NOT NULL DEFAULT 'not_started',
  ADD COLUMN IF NOT EXISTS delivery_state text NOT NULL DEFAULT 'not_started';

CREATE TABLE public.shipment_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'document',
  status text NOT NULL DEFAULT 'needed',
  guidance text,
  source_label text NOT NULL DEFAULT 'LogisLink guidance',
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shipment_requirements TO authenticated;
GRANT ALL ON public.shipment_requirements TO service_role;
ALTER TABLE public.shipment_requirements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Shipment parties can read requirements" ON public.shipment_requirements FOR SELECT TO authenticated USING (public.is_shipment_party(shipment_id, auth.uid()));
CREATE POLICY "Customers can add requirements" ON public.shipment_requirements FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.shipments s WHERE s.id = shipment_id AND s.customer_id = auth.uid()));
CREATE POLICY "Shipment parties can update requirements" ON public.shipment_requirements FOR UPDATE TO authenticated USING (public.is_shipment_party(shipment_id, auth.uid())) WITH CHECK (public.is_shipment_party(shipment_id, auth.uid()));
CREATE POLICY "Customers can delete requirements" ON public.shipment_requirements FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.shipments s WHERE s.id = shipment_id AND s.customer_id = auth.uid()));

CREATE TABLE public.shipment_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL,
  title text NOT NULL,
  document_type text NOT NULL,
  file_path text,
  external_reference text,
  status text NOT NULL DEFAULT 'uploaded',
  official_source boolean NOT NULL DEFAULT false,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shipment_documents TO authenticated;
GRANT ALL ON public.shipment_documents TO service_role;
ALTER TABLE public.shipment_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Shipment parties can read documents" ON public.shipment_documents FOR SELECT TO authenticated USING (public.is_shipment_party(shipment_id, auth.uid()));
CREATE POLICY "Shipment parties can add documents" ON public.shipment_documents FOR INSERT TO authenticated WITH CHECK (uploaded_by = auth.uid() AND public.is_shipment_party(shipment_id, auth.uid()));
CREATE POLICY "Uploaders can update documents" ON public.shipment_documents FOR UPDATE TO authenticated USING (uploaded_by = auth.uid()) WITH CHECK (uploaded_by = auth.uid() AND public.is_shipment_party(shipment_id, auth.uid()));
CREATE POLICY "Uploaders can delete documents" ON public.shipment_documents FOR DELETE TO authenticated USING (uploaded_by = auth.uid());

CREATE TRIGGER shipment_requirements_updated BEFORE UPDATE ON public.shipment_requirements FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER shipment_documents_updated BEFORE UPDATE ON public.shipment_documents FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();