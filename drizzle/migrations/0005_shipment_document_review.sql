ALTER TABLE public.shipment_documents ADD COLUMN IF NOT EXISTS reviewed_by uuid, ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
REVOKE UPDATE ON public.shipment_documents FROM authenticated;
DROP POLICY IF EXISTS "Shipment parties can add documents" ON public.shipment_documents;
CREATE POLICY "Shipment parties can add documents" ON public.shipment_documents FOR INSERT TO authenticated WITH CHECK (uploaded_by = auth.uid() AND public.is_shipment_party(shipment_id, auth.uid()) AND official_source = false AND reviewed_by IS NULL AND reviewed_at IS NULL AND status IN ('uploaded', 'customer_supplied'));
CREATE OR REPLACE FUNCTION public.review_shipment_document(_document_id uuid, _decision text, _note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE doc public.shipment_documents%ROWTYPE; caller uuid := auth.uid(); admin boolean;
BEGIN
 IF caller IS NULL THEN RAISE EXCEPTION 'Sign in to review evidence'; END IF;
 IF _decision NOT IN ('reviewed', 'needs_correction') OR _decision IS NULL THEN RAISE EXCEPTION 'Invalid review decision'; END IF;
 IF _note IS NULL OR length(trim(_note)) < 3 OR length(trim(_note)) > 1000 THEN RAISE EXCEPTION 'Explain the review result'; END IF;
 SELECT * INTO doc FROM public.shipment_documents WHERE id = _document_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Document unavailable'; END IF;
 admin := public.has_role(caller, 'admin');
 IF NOT admin AND (NOT public.is_shipment_party(doc.shipment_id, caller) OR doc.uploaded_by = caller) THEN RAISE EXCEPTION 'Only another shipment participant or an admin can review this evidence'; END IF;
 IF doc.file_path IS NULL THEN RAISE EXCEPTION 'Upload evidence before requesting document review'; END IF;
 IF doc.reviewed_at IS NOT NULL THEN RAISE EXCEPTION 'Review already recorded. Upload corrected evidence as a new document'; END IF;
 UPDATE public.shipment_documents SET status = _decision, review_note = trim(_note), reviewed_by = caller, reviewed_at = now() WHERE id = doc.id;
END;
$$;
REVOKE ALL ON FUNCTION public.review_shipment_document(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_shipment_document(uuid, text, text) TO authenticated;
COMMENT ON FUNCTION public.review_shipment_document(uuid, text, text) IS 'Manual immutable participant review of evidence; never an official government verification or approval.';