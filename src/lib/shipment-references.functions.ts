import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const shipmentReferenceSchema = z.object({
  shipmentId: z.string().uuid(),
  issuer: z.string().trim().min(2).max(100),
  reference: z.string().trim().min(3).max(100),
  type: z.enum(["carrier_reference", "bill_of_lading", "air_waybill", "container_number", "tansad", "payment_control_number"]),
});
export const addShipmentReference = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => shipmentReferenceSchema.parse(input))
  .handler(async ({ data, context }) => {
    const shipment = await context.supabase.from("shipments").select("customer_id,driver_id").eq("id", data.shipmentId).maybeSingle();
    if (shipment.error || !shipment.data) throw new Error("Shipment unavailable");
    const { data: party, error: partyError } = await context.supabase.rpc("is_shipment_party", { _shipment_id: data.shipmentId, _user_id: context.userId });
    if (partyError || !party) throw new Error("Only shipment participants can add references");
    const duplicate = await context.supabase.from("shipment_documents").select("id").eq("shipment_id", data.shipmentId).eq("external_reference", data.reference).eq("document_type", data.type).eq("title", data.issuer).maybeSingle();
    if (duplicate.error) throw new Error(duplicate.error.message);
    if (duplicate.data) throw new Error("This reference is already recorded");
    const { error } = await context.supabase.from("shipment_documents").insert({
      shipment_id: data.shipmentId, uploaded_by: context.userId, title: data.issuer,
      document_type: data.type, external_reference: data.reference,
      status: "customer_supplied", official_source: false,
      review_note: "Participant-supplied reference. No issuer lookup or official verification performed.",
    });
    if (error) throw new Error(error.message);
    return { saved: true };
  });