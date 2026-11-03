import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LONG_DISTANCE_KM } from "@/lib/pricing";

function buildTerms(input: {
  reference: string;
  pickup: string;
  dropoff: string;
  cargo: string;
  weightKg: number | null;
  distanceKm: number | null;
  priceTzs: number;
  vehicle: string | null;
}) {
  const money = `TZS ${Math.round(input.priceTzs).toLocaleString("en-US")}`;
  return [
    `LOGISLINK — TRANSPORT AGREEMENT (${input.reference})`,
    "",
    "1. PARTIES. This agreement is between the Consignor (the customer named below) and the Carrier (the transporter named below). LogisLink operates the platform that introduces the parties and records payment; LogisLink is not the carrier of the goods.",
    "",
    `2. CONSIGNMENT. Cargo: ${input.cargo}. Declared weight: ${input.weightKg ? `${input.weightKg} kg` : "as declared at loading"}. Vehicle class: ${input.vehicle ?? "as agreed"}.`,
    "",
    `3. ROUTE. Collection at ${input.pickup} and delivery at ${input.dropoff}. Planned distance: ${input.distanceKm ? `${input.distanceKm} km` : "as measured on the platform"}.${(input.distanceKm ?? 0) >= LONG_DISTANCE_KM ? " This is a long-distance haul and both parties confirm the vehicle, driver licence and insurance are valid for inter-regional transport." : ""}`,
    "",
    `4. FREIGHT CHARGE. The agreed transport charge is ${money}, payable through the LogisLink platform. Payment status is recorded separately from delivery progress. LogisLink retains a 12% service commission from the freight charge.`,
    "",
    "5. CARRIER OBLIGATIONS. The Carrier shall: (a) present a roadworthy, licensed and insured vehicle; (b) load, secure and transport the consignment with reasonable care; (c) keep the platform tracking active for the full journey; (d) deliver within the agreed window, notifying the Consignor of any delay; and (e) comply with Tanzanian road transport, weight and customs regulations, including any TRA or SUMATRA/LATRA requirements applicable to the cargo.",
    "",
    "6. CONSIGNOR OBLIGATIONS. The Consignor warrants that the cargo is lawful, accurately described, properly packaged, and that no prohibited, hazardous or undeclared goods are tendered. The Consignor is responsible for loading access and for any demurrage caused by delays on its side.",
    "",
    "7. LIABILITY. The Carrier is liable for loss of or damage to the consignment while in its custody, up to the declared value or the limit of its goods-in-transit insurance, whichever is lower. Neither party is liable for delay or loss caused by force majeure, road closure, government action, or inherent vice of the goods.",
    "",
    "8. CANCELLATION. Cancellation by the Consignor after the Carrier has departed for collection attracts a 20% cancellation fee. Cancellation by the Carrier after acceptance may reduce the Carrier's platform rating and standing.",
    "",
    "9. PROOF OF DELIVERY. Delivery is evidenced by the delivery status recorded on the platform together with the tracking log and any delivery note or photograph uploaded by the Carrier.",
    "",
    "10. DISPUTES & LAW. This agreement is governed by the laws of the United Republic of Tanzania. The parties shall first attempt resolution through LogisLink support; failing that, disputes shall be settled by the courts of Tanzania.",
    "",
    "11. ELECTRONIC SIGNATURE. The parties agree that typing their full name below constitutes a valid electronic signature under the Electronic Transactions Act, 2015.",
  ].join("\n");
}

export const ensureContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ shipmentId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: existing } = await supabase
      .from("shipment_contracts")
      .select("*")
      .eq("shipment_id", data.shipmentId)
      .maybeSingle();
    if (existing) return existing;

    const { data: shipment, error } = await supabase
      .from("shipments")
      .select(
        "id, reference, customer_id, driver_id, vehicle_id, price_tzs, distance_km, weight_kg, cargo_description, pickup_address, dropoff_address, preferred_vehicle",
      )
      .eq("id", data.shipmentId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!shipment) throw new Error("Shipment not found");
    if (shipment.customer_id !== userId && shipment.driver_id !== userId) {
      throw new Error("Only the customer or assigned transporter can open this agreement");
    }
    if (!shipment.driver_id || !shipment.price_tzs) {
      throw new Error("Accept a quote first — the agreement needs an assigned transporter and price");
    }

    const { data: driverProfile } = await supabase
      .from("driver_profiles")
      .select("company_id")
      .eq("user_id", shipment.driver_id)
      .maybeSingle();

    const { data: inserted, error: insertError } = await supabase
      .from("shipment_contracts")
      .insert({
        shipment_id: shipment.id,
        customer_id: shipment.customer_id,
        transporter_id: shipment.driver_id,
        company_id: driverProfile?.company_id ?? null,
        reference: shipment.reference,
        distance_km: shipment.distance_km,
        price_tzs: shipment.price_tzs,
        cargo_description: shipment.cargo_description,
        terms: buildTerms({
          reference: shipment.reference,
          pickup: shipment.pickup_address,
          dropoff: shipment.dropoff_address,
          cargo: shipment.cargo_description,
          weightKg: shipment.weight_kg,
          distanceKm: shipment.distance_km,
          priceTzs: shipment.price_tzs,
          vehicle: shipment.preferred_vehicle,
        }),
      })
      .select("*")
      .single();
    if (insertError) throw new Error(insertError.message);
    return inserted;
  });

export const signContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        shipmentId: z.string().uuid(),
        fullName: z.string().trim().min(3).max(120),
        password: z.string().min(1).max(200),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const email = (claims as { email?: string }).email;
    if (!email) throw new Error("Your account has no email/password sign-in. Set a password first.");
    const verify = await fetch(`${process.env["SUPABASE_URL"]}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: process.env["SUPABASE_PUBLISHABLE_KEY"]! },
      body: JSON.stringify({ email, password: data.password }),
    });
    if (!verify.ok) throw new Error("Incorrect password — signature not applied");

    const { data: me } = await supabase.from("profiles").select("signature_path").eq("id", userId).maybeSingle();
    if (!me?.signature_path) throw new Error("Upload your signature in Account settings before signing");

    const { data: contract, error } = await supabase
      .from("shipment_contracts")
      .select("*")
      .eq("shipment_id", data.shipmentId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!contract) throw new Error("Agreement not created yet");

    const now = new Date().toISOString();
    type Patch = {
      customer_name?: string;
      customer_signature?: string;
      customer_signed_at?: string;
      transporter_name?: string;
      transporter_signature?: string;
      transporter_signed_at?: string;
      status?: string;
    };
    const patch: Patch = {};
    if (contract.customer_id === userId) {
      patch.customer_name = data.fullName;
      patch.customer_signature = me.signature_path;
      patch.customer_signed_at = now;
    } else if (contract.transporter_id === userId) {
      patch.transporter_name = data.fullName;
      patch.transporter_signature = me.signature_path;
      patch.transporter_signed_at = now;
    } else {
      throw new Error("You are not a party to this agreement");
    }

    const bothSigned =
      (contract.customer_signed_at || patch.customer_signed_at) &&
      (contract.transporter_signed_at || patch.transporter_signed_at);
    patch.status = bothSigned ? "signed" : "draft";

    const { data: updated, error: updateError } = await supabase
      .from("shipment_contracts")
      .update(patch)
      .eq("id", contract.id)
      .select("*")
      .single();
    if (updateError) throw new Error(updateError.message);

    if (bothSigned) {
      await supabase.from("tracking_events").insert({
        shipment_id: data.shipmentId,
        note: "Transport agreement signed by both parties",
      });
    }
    return updated;
  });

export const contractSignatureImages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ shipmentId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    // RLS limits this read to the parties of the contract.
    const { data: contract } = await context.supabase
      .from("shipment_contracts")
      .select("customer_signature, transporter_signature, customer_signed_at, transporter_signed_at")
      .eq("shipment_id", data.shipmentId)
      .maybeSingle();
    if (!contract) throw new Error("Agreement not found");
    if (!contract.customer_signed_at || !contract.transporter_signed_at) throw new Error("Both parties must sign first");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    async function toDataUrl(path: string | null) {
      if (!path || !path.includes("/")) return null;
      const { data: file } = await supabaseAdmin.storage.from("signatures").download(path);
      if (!file) return null;
      const bytes = new Uint8Array(await file.arrayBuffer());
      let bin = "";
      for (const b of bytes) bin += String.fromCharCode(b);
      return `data:${file.type || "image/png"};base64,${btoa(bin)}`;
    }
    return {
      customer: await toDataUrl(contract.customer_signature),
      transporter: await toDataUrl(contract.transporter_signature),
    };
  });
