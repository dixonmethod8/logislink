import { createServerFn } from "@tanstack/react-start";
import { generateResponse, GatewayError } from "@lovable.dev/ai-gateway";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { shipmentIssueSchema, canRequestIssueAdvice, ISSUE_INSTRUCTIONS } from "./shipment-issue-validation";

export const recommendShipmentSteps = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => shipmentIssueSchema.parse(input))
  .handler(async ({ data, context }) => {
    const shipment = await context.supabase.from("shipments").select("customer_id,status,journey_type").eq("id", data.shipmentId).maybeSingle();
    if (shipment.error || !shipment.data || !canRequestIssueAdvice(shipment.data.customer_id, context.userId)) throw new Error("Only the shipment customer can request issue guidance");
    const [events, requirements, payments] = await Promise.all([
      context.supabase.from("tracking_events").select("status,note,created_at").eq("shipment_id", data.shipmentId).order("created_at", { ascending: false }).limit(20),
      context.supabase.from("shipment_requirements").select("title,status,guidance,source_label").eq("shipment_id", data.shipmentId),
      context.supabase.from("payments").select("status,provider,updated_at").eq("shipment_id", data.shipmentId).order("created_at", { ascending: false }).limit(5),
    ]);
    if (events.error || requirements.error || payments.error) throw new Error("Could not read the latest shipment information. No advice was generated");
    const checkedAt = new Date().toISOString();
    try {
      // One-shot advice, not a chat: no transcript or issue text is stored by the app.
      const result = await generateResponse({
        model: "openai/gpt-6-astra",
        instructions: ISSUE_INSTRUCTIONS,
        input: JSON.stringify({ issue: data.issue, language: data.language, checkedAt, status: shipment.data.status, journey: shipment.data.journey_type, events: events.data, requirements: requirements.data, payments: payments.data }),
        max_output_tokens: 2500,
      });
      const text = result.output.flatMap((item) => item.type === "message" ? item.content.flatMap((part) => part.type === "output_text" ? [part.text] : []) : []).join("\n");
      if (!text) throw new Error("The assistant returned no guidance. Your issue has not been submitted as a support case");
      return { text, status: shipment.data.status, checkedAt };
    } catch (error) {
      if (error instanceof GatewayError) {
        if (error.code === "payment_required") throw new Error("AI guidance is paused because the app needs AI credits. Your issue text is still here");
        if (error.code === "rate_limited") throw new Error("AI guidance is busy. Please wait before trying again");
        if (error.code === "permission_denied") throw new Error("AI guidance is unavailable under the current workspace access settings");
        throw new Error("AI guidance could not finish. No shipment changes were made; keep your issue text and check tracking");
      }
      throw error;
    }
  });