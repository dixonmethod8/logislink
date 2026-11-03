import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { FileCheck2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { reviewShipmentDocument } from "@/lib/document-review.functions";
import { documentReviewSchema } from "@/lib/document-review-validation";

export function DocumentReview({ documentId, shipmentId }: { documentId: string; shipmentId: string }) {
  const review = useServerFn(reviewShipmentDocument);
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState<"reviewed" | "needs_correction">("reviewed");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError("");
    const parsed = documentReviewSchema.safeParse({ documentId, decision, note });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check the review"); return; }
    setPending(true);
    try {
      await review({ data: parsed.data });
      await queryClient.invalidateQueries({ queryKey: ["shipment-documents", shipmentId] });
      setOpen(false);
    } catch (error) { setError(error instanceof Error ? error.message : "Could not save review"); }
    finally { setPending(false); }
  }
  if (!open) return <Button size="sm" variant="outline" onClick={() => setOpen(true)}><FileCheck2 className="size-4" /> Review evidence</Button>;
  return <form onSubmit={submit} className="mt-3 w-full space-y-3 border-t pt-3">
    <Label htmlFor={`review-result-${documentId}`}>Review result</Label>
    <Select value={decision} onValueChange={(value) => setDecision(value === "needs_correction" ? "needs_correction" : "reviewed")} disabled={pending}><SelectTrigger id={`review-result-${documentId}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="reviewed">Evidence reviewed</SelectItem><SelectItem value="needs_correction">Needs correction</SelectItem></SelectContent></Select>
    <Label htmlFor={`review-note-${documentId}`}>Reason / observations</Label>
    <Textarea id={`review-note-${documentId}`} value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} disabled={pending} />
    <p className="text-xs text-muted-foreground">Manual shipment review only—not issuer verification or an official approval. Saved reviews cannot be changed.</p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex gap-2"><Button size="sm" disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : <FileCheck2 className="size-4" />} Save review</Button><Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button></div>
  </form>;
}