import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { addShipmentReference, shipmentReferenceSchema } from "@/lib/shipment-references.functions";

export const REFERENCE_TYPES = [
  ["carrier_reference", "Carrier tracking reference"], ["bill_of_lading", "Bill of Lading"],
  ["air_waybill", "Air waybill"], ["container_number", "Container number"],
  ["tansad", "TANSAD reference"], ["payment_control_number", "Payment control number"],
] as const;
export function ShipmentReferences({ shipmentId }: { shipmentId: string }) {
  const add = useServerFn(addShipmentReference);
  const queryClient = useQueryClient();
  const [type, setType] = useState("carrier_reference");
  const [issuer, setIssuer] = useState("");
  const [reference, setReference] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  async function save(event: React.FormEvent) {
    event.preventDefault(); setError(""); setSaved(false);
    const parsed = shipmentReferenceSchema.safeParse({ shipmentId, issuer, reference, type });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check the reference"); return; }
    setPending(true);
    try { await add({ data: parsed.data }); setReference(""); setSaved(true); await queryClient.invalidateQueries({ queryKey: ["shipment-documents", shipmentId] }); }
    catch (error) { setError(error instanceof Error ? error.message : "Could not save the reference"); }
    finally { setPending(false); }
  }
  return <section className="border-t pt-5"><h3 className="font-display text-base font-semibold">External references</h3><form onSubmit={save} className="mt-4 space-y-3"><div className="grid gap-3 sm:grid-cols-3"><div className="space-y-2"><Label>Reference type</Label><Select value={type} onValueChange={setType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{REFERENCE_TYPES.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="reference-issuer">Issuer / carrier</Label><Input id="reference-issuer" maxLength={100} value={issuer} onChange={(e) => setIssuer(e.target.value)} /></div><div className="space-y-2"><Label htmlFor="external-reference">Reference number</Label><Input id="external-reference" maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} /></div></div><Button variant="outline" disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Add reference</Button>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}{saved && <p role="status" className="text-sm text-success">Reference saved as unverified participant-supplied information.</p>}</form><p className="mt-3 text-xs text-muted-foreground">Recording a reference does not confirm ownership, payment, carrier release or customs approval.</p></section>;
}