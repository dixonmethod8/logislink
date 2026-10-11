import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function isAdmin(supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" }) => PromiseLike<{ data: boolean | null }> }, userId: string) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  return Boolean(data);
}

/** Short-lived download link for a private document the caller may see. */
export const documentLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ bucket: z.enum(["verification-docs", "cargo-photos"]), path: z.string().min(3).max(500) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    let allowed = data.path.startsWith(`${userId}/`) || (await isAdmin(supabase as never, userId));
    if (!allowed && data.bucket === "cargo-photos") {
      // RLS only returns documents of shipments the caller is a party to.
      const { data: doc } = await supabase.from("shipment_documents").select("id").eq("file_path", data.path).maybeSingle();
      allowed = Boolean(doc);
    }
    if (!allowed) throw new Error("You cannot open this document");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage.from(data.bucket).createSignedUrl(data.path, 120, { download: true });
    if (error || !signed) throw new Error(error?.message ?? "Document unavailable");
    return { url: signed.signedUrl };
  });

export type RegistryResult = { authority: string; check: string; result: "match" | "missing" | "format_error"; detail: string };

/**
 * SIMULATION of LATRA / TRA / NIDA registry checks. No government system is contacted;
 * results only test that the details provided are complete and well-formed.
 */
export const simulatedRegistryCheck = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context.supabase as never, context.userId))) throw new Error("Admins only");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: profile }, { data: driver }, { data: vehicles }] = await Promise.all([
      supabaseAdmin.from("profiles").select("national_id_number, national_id_url").eq("id", data.userId).maybeSingle(),
      supabaseAdmin.from("driver_profiles").select("license_number, license_url").eq("user_id", data.userId).maybeSingle(),
      supabaseAdmin.from("vehicles").select("plate_number").eq("owner_id", data.userId),
    ]);
    const nida = profile?.national_id_number?.replace(/\D/g, "") ?? "";
    const results: RegistryResult[] = [
      {
        authority: "NIDA",
        check: "National ID number",
        result: !nida ? "missing" : nida.length === 20 ? "match" : "format_error",
        detail: !nida ? "No ID number provided" : nida.length === 20 ? "20-digit format valid" : "NIDA numbers have 20 digits",
      },
      {
        authority: "LATRA / Police",
        check: "Driving licence",
        result: !driver?.license_number ? "missing" : /^\d{10}$|^[A-Z0-9]{6,12}$/i.test(driver.license_number) ? "match" : "format_error",
        detail: driver?.license_url ? "Licence copy uploaded" : "No licence copy uploaded",
      },
      {
        authority: "TRA",
        check: "Vehicle registration",
        result: !vehicles?.length ? "missing" : vehicles.every((v) => /^T\s?\d{3}\s?[A-Z]{3}$/i.test(v.plate_number)) ? "match" : "format_error",
        detail: vehicles?.length ? vehicles.map((v) => v.plate_number).join(", ") : "No vehicles registered",
      },
    ];
    return { simulated: true, checkedAt: new Date().toISOString(), results };
  });

export const runDataCleanup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await isAdmin(context.supabase as never, context.userId))) throw new Error("Admins only");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("purge_stale_data");
    if (error) throw new Error(error.message);
    return data as { notifications: number; abandoned_payments: number };
  });
