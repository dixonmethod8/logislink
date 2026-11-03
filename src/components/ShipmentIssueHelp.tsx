import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Compass, Loader2, Download } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { recommendShipmentSteps } from "@/lib/shipment-issue.functions";
import { shipmentIssueSchema } from "@/lib/shipment-issue-validation";

export function ShipmentIssueHelp({ shipmentId }: { shipmentId: string }) {
  const recommend = useServerFn(recommendShipmentSteps);
  const [issue, setIssue] = useState("");
  const [language, setLanguage] = useState<"en" | "sw">("en");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [advice, setAdvice] = useState<{ text: string; status: string; checkedAt: string } | null>(null);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError("");
    const parsed = shipmentIssueSchema.safeParse({ shipmentId, issue, language });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Describe your issue"); return; }
    setPending(true); setAdvice(null);
    try { setAdvice(await recommend({ data: parsed.data })); }
    catch (error) { setError(error instanceof Error ? error.message : "Guidance is unavailable"); }
    finally { setPending(false); }
  }
  async function download() {
    if (!advice) return;
    const { jsPDF } = await import("jspdf"); const pdf = new jsPDF();
    const lines = pdf.splitTextToSize(`LOGISLINK — AI ISSUE GUIDANCE\n${advice.status} · ${advice.checkedAt}\nAdvisory only — not an official decision or submitted support case.\n\n${advice.text}`, 175);
    let y = 18;
    for (const line of lines) { if (y > 280) { pdf.addPage(); y = 18; } pdf.text(line, 17, y); y += 6; }
    pdf.save("logislink-issue-guidance.pdf");
  }
  return <section className="border-t py-6" id="shipment-support">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Compass className="size-5 text-primary" /> Shipment issue guidance</h2><span className="text-xs text-muted-foreground">AI-assisted · advisory only</span></div>
    <form onSubmit={submit} className="mt-4 space-y-3">
      <Label htmlFor="shipment-issue">What happened?</Label>
      <Textarea id="shipment-issue" maxLength={2000} rows={3} placeholder="My shipment has not moved since yesterday…" value={issue} onChange={(e) => setIssue(e.target.value)} disabled={pending} />
      <div className="flex flex-wrap items-center gap-3"><Select value={language} onValueChange={(v) => setLanguage(v === "sw" ? "sw" : "en")} disabled={pending}><SelectTrigger aria-label="Guidance language" className="w-36"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="en">English</SelectItem><SelectItem value="sw">Kiswahili</SelectItem></SelectContent></Select><Button disabled={pending} type="submit">{pending ? <Loader2 className="size-4 animate-spin" /> : <Compass className="size-4" />} {pending ? "Checking shipment…" : "Recommend next steps"}</Button></div>
      <p className="text-xs text-muted-foreground">Sent to AI with shipment status and recent updates. Avoid passwords, PINs and identity numbers. This does not open a support case.</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
    {advice && <div className="mt-5 space-y-4" role="status"><div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground"><span>Based on {advice.status.replaceAll("_", " ")} · {new Date(advice.checkedAt).toLocaleString()}</span><Button variant="outline" size="sm" onClick={() => void download()}><Download className="size-4" /> Download guidance</Button></div><div className="issue-prose text-sm"><ReactMarkdown>{advice.text}</ReactMarkdown></div></div>}
  </section>;
}