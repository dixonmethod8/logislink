import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { documentReviewSchema } from "./document-review-validation";

export const reviewShipmentDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => documentReviewSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("review_shipment_document", {
      _document_id: data.documentId, _decision: data.decision, _note: data.note,
    });
    if (error) throw new Error(error.message);
    return { saved: true };
  });