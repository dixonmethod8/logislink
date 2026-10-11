import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Download, FlaskConical, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { documentLink, runDataCleanup, simulatedRegistryCheck, type RegistryResult } from "@/lib/compliance.functions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

/** Admin document review with SIMULATED registry checks and data cleanup. */
export function AdminCompliance() {
  const queryClient = useQueryClient();
  const link = useServerFn(documentLink);
  const check = useServerFn(simulatedRegistryCheck);
  const cleanup = useServerFn(runDataCleanup);
  const [results, setResults] = useState<Record<string, RegistryResult[]>>({});

  const people = useQuery({
    queryKey: ["admin-compliance"],
    queryFn: async () => {
      const [profiles, drivers] = await Promise.all([
        supabase.from("profiles").select("id, full_name, verification, national_id_url").order("created_at", { ascending: false }).limit(50),
        supabase.from("driver_profiles").select("user_id, license_url, status"),
      ]);
      const byUser = new Map((drivers.data ?? []).map((d) => [d.user_id, d]));
      return (profiles.data ?? []).map((p) => ({ ...p, driver: byUser.get(p.id) ?? null }));
    },
  });

  async function open(path: string) {
    try {
      const { url } = await link({ data: { bucket: "verification-docs", path } });
      window.open(url, "_blank", "noopener");
    } catch (error) {
      toast.error((error as Error).message);
    }
  }

  const decide = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "verified" | "rejected" }) => {
      const { error } = await supabase.from("profiles").update({ verification: status }).eq("id", id);
      if (error) throw error;
      await supabase.from("driver_profiles").update({ status }).eq("user_id", id);
    },
    onSuccess: () => {
      toast.success("Decision recorded");
      void queryClient.invalidateQueries({ queryKey: ["admin-compliance"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const clean = useMutation({
    mutationFn: () => cleanup(),
    onSuccess: (r) => toast.success(`Removed ${r.notifications} old alerts and ${r.abandoned_payments} abandoned payments`),
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <section className="surface-panel space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold">Document review</h2>
          <p className="text-xs text-muted-foreground">
            Registry checks are a <strong>simulation</strong> — they test format and completeness only. LATRA, TRA and NIDA are not contacted.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => clean.mutate()} disabled={clean.isPending}>
          <Trash2 className="size-4" /> Clean up old data
        </Button>
      </div>
      <ul className="divide-y">
        {(people.data ?? []).map((p) => (
          <li key={p.id} className="space-y-2 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium">{p.full_name ?? "Unnamed"}</p>
                <Badge variant="outline" className="capitalize">{p.verification}</Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                {p.national_id_url && <Button size="sm" variant="ghost" onClick={() => void open(p.national_id_url!)}><Download className="size-4" /> ID</Button>}
                {p.driver?.license_url && <Button size="sm" variant="ghost" onClick={() => void open(p.driver!.license_url!)}><Download className="size-4" /> Licence</Button>}
                <Button size="sm" variant="outline" onClick={() => check({ data: { userId: p.id } }).then((r) => setResults((s) => ({ ...s, [p.id]: r.results }))).catch((e: Error) => toast.error(e.message))}>
                  <FlaskConical className="size-4" /> Simulated check
                </Button>
                <Button size="sm" onClick={() => decide.mutate({ id: p.id, status: "verified" })}>Approve</Button>
                <Button size="sm" variant="ghost" onClick={() => decide.mutate({ id: p.id, status: "rejected" })}>Reject</Button>
              </div>
            </div>
            {results[p.id] && (
              <ul className="grid gap-2 sm:grid-cols-3">
                {results[p.id]!.map((r) => (
                  <li key={r.authority} className="rounded-lg border p-2 text-xs">
                    <p className="font-medium">{r.authority} · {r.check} <span className="text-muted-foreground">(simulation)</span></p>
                    <p className={r.result === "match" ? "text-success" : "text-destructive"}>
                      {r.result === "match" ? "Looks valid" : r.result === "missing" ? "Missing" : "Format problem"}
                    </p>
                    <p className="text-muted-foreground">{r.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
