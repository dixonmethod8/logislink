import { createFileRoute } from "@tanstack/react-router";

/**
 * Sends any queued SMS alerts. Call on a schedule (or after key events) with the
 * header `x-cron-secret` matching the CRON_SECRET value.
 */
export const Route = createFileRoute("/api/public/cron/dispatch-sms")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected = process.env["CRON_SECRET"];
        const json = (body: unknown, status = 200) =>
          new Response(JSON.stringify(body), {
            status,
            headers: { "Content-Type": "application/json" },
          });

        if (!expected || request.headers.get("x-cron-secret") !== expected) {
          return json({ ok: false, error: "Unauthorized" }, 401);
        }

        const { smsConfigured, sendSms } = await import("@/lib/sms.server");
        if (!smsConfigured()) return json({ ok: true, sent: 0, note: "SMS provider not configured" });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: queued } = await supabaseAdmin
          .from("notifications")
          .select("id, title, body, sms_to")
          .eq("sms_status", "queued")
          .not("sms_to", "is", null)
          .order("created_at", { ascending: true })
          .limit(50);

        let sent = 0;
        for (const item of queued ?? []) {
          if (!item.sms_to) continue;
          const result = await sendSms(item.sms_to, `Tujuane: ${item.title}. ${item.body ?? ""}`.trim());
          await supabaseAdmin
            .from("notifications")
            .update({
              sms_status: result.ok ? "sent" : "failed",
              sms_error: result.error ?? null,
              sent_at: new Date().toISOString(),
            })
            .eq("id", item.id);
          if (result.ok) sent += 1;
        }

        return json({ ok: true, sent, queued: queued?.length ?? 0 });
      },
    },
  },
});
