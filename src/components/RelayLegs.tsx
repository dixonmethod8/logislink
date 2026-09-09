import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Boxes, Loader2, Plus, ScanLine } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/useAccount";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatTzs } from "@/lib/logistics";
import { ScanDialog } from "@/components/ScanDialog";

export const LEG_MODES = [
  { value: "road", label: "Road" },
  { value: "local", label: "Local pickup / last mile" },
  { value: "rail", label: "Rail" },
  { value: "sea", label: "Sea / lake ferry" },
  { value: "air", label: "Air" },
] as const;

const LEG_STATUS_LABEL: Record<string, string> = {
  pending: "Awaiting transporter",
  assigned: "Transporter assigned",
  in_progress: "In hand",
  completed: "Handed over",
};

export function RelayLegs({
  shipmentId,
  trackingCode,
  isCustomer,
  pickupLabel,
  dropoffLabel,
}: {
  shipmentId: string;
  trackingCode: string;
  isCustomer: boolean;
  pickupLabel: string;
  dropoffLabel: string;
}) {
  const { user } = useAccount();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [scanLegId, setScanLegId] = useState<string | null>(null);
  const [scanType, setScanType] = useState<"pickup" | "handover" | "delivery" | "checkpoint">(
    "pickup",
  );
  const [form, setForm] = useState({
    title: "",
    mode: "road",
    from: pickupLabel,
    to: dropoffLabel,
    price: "",
  });

  const legsQuery = useQuery({
    queryKey: ["legs", shipmentId],
    refetchInterval: 20000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shipment_legs")
        .select("*")
        .eq("shipment_id", shipmentId)
        .order("sequence");
      if (error) throw error;
      return data;
    },
  });

  const scansQuery = useQuery({
    queryKey: ["scans", shipmentId],
    refetchInterval: 20000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("handover_scans")
        .select("*")
        .eq("shipment_id", shipmentId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const addLeg = useMutation({
    mutationFn: async () => {
      const next = (legsQuery.data?.length ?? 0) + 1;
      const { error } = await supabase.from("shipment_legs").insert({
        shipment_id: shipmentId,
        sequence: next,
        title: form.title.trim() || `Leg ${next}`,
        mode: form.mode,
        from_label: form.from.trim() || pickupLabel,
        to_label: form.to.trim() || dropoffLabel,
        price_tzs: form.price ? Number(form.price) : null,
      });
      if (error) throw error;
      await supabase.from("shipments").update({ multi_leg: true }).eq("id", shipmentId);
    },
    onSuccess: () => {
      toast.success("Leg added — transporters can now claim it");
      setShowForm(false);
      setForm((f) => ({ ...f, title: "", price: "" }));
      void queryClient.invalidateQueries({ queryKey: ["legs", shipmentId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const claimLeg = useMutation({
    mutationFn: async (legId: string) => {
      if (!user) throw new Error("Sign in first");
      const { error } = await supabase
        .from("shipment_legs")
        .update({ transporter_id: user.id, status: "assigned" })
        .eq("id", legId)
        .is("transporter_id", null);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Leg claimed. Scan the label when you collect the cargo.");
      void queryClient.invalidateQueries({ queryKey: ["legs", shipmentId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const legs = legsQuery.data ?? [];

  return (
    <section className="surface-panel space-y-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold">Relay legs</h2>
          <p className="text-xs text-muted-foreground">
            Split long hauls between transporters. Every handover is scanned against{" "}
            <span className="font-medium">{trackingCode}</span>, so the timeline stays continuous.
          </p>
        </div>
        {isCustomer && (
          <Button variant="outline" size="sm" onClick={() => setShowForm((value) => !value)}>
            <Plus className="size-4" /> Add leg
          </Button>
        )}
      </div>

      {showForm && (
        <div className="grid gap-3 rounded-lg border border-dashed p-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="leg-title">Leg name</Label>
            <Input
              id="leg-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Dar es Salaam to Morogoro trunk run"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="leg-from">From</Label>
            <Input
              id="leg-from"
              value={form.from}
              onChange={(e) => setForm({ ...form, from: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="leg-to">To</Label>
            <Input
              id="leg-to"
              value={form.to}
              onChange={(e) => setForm({ ...form, to: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Mode</Label>
            <Select value={form.mode} onValueChange={(value) => setForm({ ...form, mode: value })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LEG_MODES.map((mode) => (
                  <SelectItem key={mode.value} value={mode.value}>
                    {mode.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="leg-price">Leg budget (TZS)</Label>
            <Input
              id="leg-price"
              inputMode="numeric"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
          </div>
          <Button
            className="sm:col-span-2"
            disabled={addLeg.isPending}
            onClick={() => addLeg.mutate()}
          >
            {addLeg.isPending && <Loader2 className="size-4 animate-spin" />} Save leg
          </Button>
        </div>
      )}

      <ol className="space-y-3">
        {legs.map((leg) => {
          const mine = leg.transporter_id === user?.id;
          return (
            <li key={leg.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-muted text-xs font-semibold">
                    {leg.sequence}
                  </span>
                  <p className="font-medium">{leg.title ?? `Leg ${leg.sequence}`}</p>
                </div>
                <Badge variant="outline" className="capitalize">
                  {LEG_STATUS_LABEL[leg.status] ?? leg.status}
                </Badge>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                {leg.from_label} → {leg.to_label} · {leg.mode}
                {leg.price_tzs ? ` · ${formatTzs(Number(leg.price_tzs))}` : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {!leg.transporter_id && !isCustomer && (
                  <Button size="sm" variant="outline" onClick={() => claimLeg.mutate(leg.id)}>
                    <Boxes className="size-4" /> Claim this leg
                  </Button>
                )}
                {mine && leg.status !== "completed" && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setScanType(leg.sequence === 1 ? "pickup" : "checkpoint");
                        setScanLegId(leg.id);
                      }}
                    >
                      <ScanLine className="size-4" />
                      {leg.sequence === 1 ? "Scan collection" : "Scan checkpoint"}
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        setScanType(
                          leg.sequence === legs.length ? "delivery" : "handover",
                        );
                        setScanLegId(leg.id);
                      }}
                    >
                      <ScanLine className="size-4" />
                      {leg.sequence === legs.length ? "Scan delivery" : "Scan handover"}
                    </Button>
                  </>
                )}
                {mine && (
                  <span className="self-center text-xs text-muted-foreground">
                    Handover code {leg.handover_code}
                  </span>
                )}
              </div>
            </li>
          );
        })}
        {legs.length === 0 && (
          <li className="text-sm text-muted-foreground">
            Single transporter journey — add legs if the cargo will change hands on the way.
          </li>
        )}
      </ol>

      {(scansQuery.data?.length ?? 0) > 0 && (
        <div className="rounded-lg bg-muted/30 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Scan log
          </p>
          <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
            {(scansQuery.data ?? []).map((scan) => (
              <li key={scan.id}>
                {new Date(scan.created_at).toLocaleString("en-GB")} · {scan.scan_type}
                {scan.device_label ? ` · ${scan.device_label}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      <ScanDialog
        open={Boolean(scanLegId)}
        onOpenChange={(open) => !open && setScanLegId(null)}
        shipmentId={shipmentId}
        legId={scanLegId}
        expectedCode={trackingCode}
        scanType={scanType}
        onDone={() => {
          setScanLegId(null);
          void queryClient.invalidateQueries({ queryKey: ["legs", shipmentId] });
          void queryClient.invalidateQueries({ queryKey: ["scans", shipmentId] });
          void queryClient.invalidateQueries({ queryKey: ["tracking", shipmentId] });
          void queryClient.invalidateQueries({ queryKey: ["shipment", shipmentId] });
        }}
      />
    </section>
  );
}
