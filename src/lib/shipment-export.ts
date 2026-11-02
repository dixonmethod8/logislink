export async function downloadShipmentRecord(input: {
  reference: string;
  trackingCode: string | null;
  status: string;
  pickup: string;
  dropoff: string;
  cargo: string;
  requirements: Array<{ title: string; status: string }>;
  documents: Array<{ title: string; document_type: string; status: string; external_reference: string | null }>;
}) {
  const { jsPDF } = await import("jspdf"); const pdf = new jsPDF();
  const content = ["TUJUANE — SHIPMENT PREPARATION RECORD", input.reference, `Tracking: ${input.trackingCode ?? "Not assigned"}`, `Transport: ${input.status}`, `Pickup: ${input.pickup}`, `Destination: ${input.dropoff}`, `Cargo: ${input.cargo}`, "", "Platform record only — not a permit, customs release or carrier-issued Bill of Lading.", "", "REQUIREMENTS", ...input.requirements.map((r) => `${r.title}: ${r.status}`), "", "DOCUMENTS / REFERENCES", ...input.documents.map((d) => `${d.title} · ${d.document_type} · ${d.status}${d.external_reference ? ` · ${d.external_reference} (unverified)` : ""}`)];
  let y = 18; pdf.setFontSize(10);
  for (const text of content) { for (const line of pdf.splitTextToSize(text, 176)) { if (y > 280) { pdf.addPage(); y = 18; } pdf.text(line, 17, y); y += 6; } }
  pdf.save(`${input.reference}-shipment-record.pdf`);
}