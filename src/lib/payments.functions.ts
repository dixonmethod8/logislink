import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const initiateInput = z.object({
  shipmentId: z.string().uuid(),
  method: z.enum(["mpesa", "airtel_money", "mixx", "halopesa", "card", "bank"]),
  phone: z.string().trim().min(9).max(20).optional(),
  origin: z.string().url(),
});

export const initiatePayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => initiateInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: shipment, error } = await supabase
      .from("shipments")
      .select("id, reference, price_tzs, budget_tzs, customer_id, cargo_description, status")
      .eq("id", data.shipmentId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!shipment) throw new Error("Shipment not found");
    if (shipment.customer_id !== userId) throw new Error("You can only pay for your own shipment");

    const amount = shipment.price_tzs ?? shipment.budget_tzs;
    if (!amount || amount <= 0) throw new Error("Accept a quote before paying");

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, email, phone")
      .eq("id", userId)
      .maybeSingle();

    const reference = `${shipment.reference}-${Date.now().toString(36).toUpperCase()}`;
    const { chargeCustomer, providerConfigured } = await import("@/lib/payments.server");

    const charge = !providerConfigured()
      ? { provider: "simulation", providerRef: `SIM-${reference}`, checkoutUrl: null, status: "pending", raw: { simulated: true } }
      : await chargeCustomer({
      reference,
      amountTzs: amount,
      method: data.method,
      ...(data.phone || profile?.phone ? { phone: data.phone ?? profile?.phone ?? "" } : {}),
      ...(profile?.email ? { email: profile.email } : {}),
      ...(profile?.full_name ? { name: profile.full_name } : {}),
      description: `LogisLink ${shipment.reference}`,
      callbackUrl: `${data.origin}/api/public/webhooks/payments`,
      returnUrl: `${data.origin}/shipments/${shipment.id}`,
    });

    const { data: payment, error: insertError } = await supabase
      .from("payments")
      .insert({
        shipment_id: shipment.id,
        customer_id: userId,
        amount_tzs: amount,
        method: data.method,
        provider: charge.provider,
        provider_ref: charge.providerRef,
        checkout_url: charge.checkoutUrl,
        status: charge.status === "paid" ? "paid" : "processing",
        metadata: { reference, raw: charge.raw } as never,
      })
      .select("id, status, checkout_url")
      .single();
    if (insertError) throw new Error(insertError.message);

    return {
      simulated: charge.provider === "simulation",
      paymentId: payment.id,
      status: payment.status,
      checkoutUrl: payment.checkout_url,
      reference,
    };
  });

export const getPaymentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ paymentId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: payment, error } = await context.supabase
      .from("payments")
      .select("id, status, amount_tzs, method, created_at")
      .eq("id", data.paymentId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!payment) throw new Error("Payment not found");
    return payment;
  });

/** Simulation mode only: customer approves the prompt with a 4-digit PIN. */
export const confirmSimulatedPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ paymentId: z.string().uuid(), pin: z.string().regex(/^\d{4}$/) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: payment } = await context.supabase
      .from("payments")
      .select("id, shipment_id, customer_id, provider, status")
      .eq("id", data.paymentId)
      .maybeSingle();
    if (!payment || payment.customer_id !== context.userId) throw new Error("Payment not found");
    if (payment.provider !== "simulation") throw new Error("This payment is handled by the live provider");
    if (payment.status === "paid") return { status: "paid" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("payments").update({ status: "paid", updated_at: new Date().toISOString() }).eq("id", payment.id);
    if (payment.shipment_id) {
      await supabaseAdmin.from("tracking_events").insert({ shipment_id: payment.shipment_id, note: "Payment confirmed (simulation mode)" });
    }
    return { status: "paid" };
  });
