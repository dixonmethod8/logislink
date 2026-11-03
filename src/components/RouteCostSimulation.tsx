import { useState } from "react";
import { Calculator, Download } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { formatTzs } from "@/lib/logistics";
import { routeCostSchema, simulateRouteCost } from "@/lib/route-simulation";

const fields = [
  ["distanceKm", "Route distance (km)"], ["detourKm", "Extra / return distance (km)"],
  ["litresPer100Km", "Fuel consumption (L/100 km)"], ["fuelPrice", "Fuel price (TZS/L)"],
  ["waitingHours", "Waiting time (hours)"], ["waitingRate", "Waiting cost (TZS/hour)"], ["handling", "Handling cost (TZS)"],
] as const;
export function RouteCostSimulation({ distanceKm = 0 }: { distanceKm?: number }) {
  const [values, setValues] = useState({ distanceKm, detourKm: 0, litresPer100Km: 0, fuelPrice: 0, waitingHours: 0, waitingRate: 0, handling: 0 });
  const parsed = routeCostSchema.safeParse(values);
  const result = parsed.success ? simulateRouteCost(parsed.data) : null;
  async function download() {
    if (!result) return;
    const { jsPDF } = await import("jspdf"); const pdf = new jsPDF();
    pdf.text("LOGISLINK — ROUTE COST SIMULATION", 18, 20);
    pdf.text("Estimate only. Not a quote, payment or guaranteed saving.", 18, 32);
    let y = 50;
    for (const [key, label] of fields) { pdf.text(`${label}: ${values[key]}`, 18, y); y += 10; }
    pdf.text(`Estimated total: TZS ${result.total.toLocaleString()}`, 18, y + 10);
    pdf.save("logislink-route-cost-estimate.pdf");
  }
  return <section className="border-t py-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Calculator className="size-5 text-primary" /> Route cost simulation</h2><span className="text-xs text-warning-foreground">Estimate only</span></div>
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{fields.map(([key, label]) => <div key={key} className="space-y-2"><Label htmlFor={`cost-${key}`}>{label}</Label><Input id={`cost-${key}`} type="number" min={0} value={values[key]} onChange={(e) => setValues((v) => ({ ...v, [key]: Number(e.target.value) }))} /></div>)}</div>
    {result ? <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t pt-4"><div><p className="text-xs text-muted-foreground">Fuel {formatTzs(result.fuel)} · Waiting {formatTzs(result.waiting)} · Handling {formatTzs(result.handling)}</p><p className="mt-1 font-display text-xl font-semibold">{formatTzs(result.total)}</p></div><Button variant="outline" onClick={() => void download()}><Download className="size-4" /> Download estimate</Button></div> : <p role="alert" className="mt-3 text-sm text-destructive">Enter non-negative costs within reasonable limits.</p>}
    <p className="mt-3 text-xs text-muted-foreground">Your assumptions only. Not a binding quote, payout or guaranteed saving; no simulated costs are saved.</p>
  </section>;
}