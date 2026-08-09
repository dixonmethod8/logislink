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
    const { chargeCustomer } = await import("@/lib/payments.server");

    const charge = await chargeCustomer({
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
