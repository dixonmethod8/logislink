import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/webhooks/payments")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        let body: Record<string, unknown>;
        try {
          body = JSON.parse(raw) as Record<string, unknown>;
        } catch {
          body = Object.fromEntries(new URLSearchParams(raw));
        }

        const { parseWebhook, activeProvider } = await import("@/lib/payments.server");
        const event = parseWebhook(activeProvider(), body);
        if (!event.reference) {
          return new Response(JSON.stringify({ ok: false, error: "Missing reference" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: payment } = await supabaseAdmin
          .from("payments")
          .select("id, shipment_id, amount_tzs, status")
          .or(`provider_ref.eq.${event.reference},metadata->>reference.eq.${event.reference}`)
          .maybeSingle();

        if (!payment) {
          return new Response(JSON.stringify({ ok: false, error: "Unknown payment" }), {
            status: 404,
            headers: { "Content-Type": "application/json" },
          });
        }

        if (payment.status !== "paid") {
          await supabaseAdmin
            .from("payments")
            .update({ status: event.status, updated_at: new Date().toISOString() })
            .eq("id", payment.id);

          if (event.status === "paid" && payment.shipment_id) {
            await supabaseAdmin.from("tracking_events").insert({
              shipment_id: payment.shipment_id,
              note: "Payment confirmed",
            });
          }
        }

        return new Response(JSON.stringify({ ok: true }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
