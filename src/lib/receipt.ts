type ReceiptInput = {
  reference: string;
  trackingCode: string | null;
  pickup: string;
  dropoff: string;
  amountTzs: number;
  method: string;
  provider: string;
  paidAt: string;
  paymentId: string;
};

/** Generates and downloads a PDF payment receipt in the browser. */
export async function downloadReceipt(input: ReceiptInput) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a5" });
  doc.setFontSize(16);
  doc.text("LOGISLINK — Payment receipt", 12, 16);
  doc.setFontSize(9);
  const rows: [string, string][] = [
    ["Receipt no.", input.paymentId.slice(0, 8).toUpperCase()],
    ["Order", input.reference],
    ["Tracking code", input.trackingCode ?? "—"],
    ["From", input.pickup],
    ["To", input.dropoff],
    ["Method", input.method.replaceAll("_", " ")],
    ["Paid on", new Date(input.paidAt).toLocaleString("en-GB")],
    ["Amount", `TZS ${Math.round(input.amountTzs).toLocaleString("en-US")}`],
  ];
  let y = 28;
  for (const [label, value] of rows) {
    doc.text(label, 12, y);
    doc.text(doc.splitTextToSize(value, 85) as string[], 50, y);
    y += 8;
  }
  if (input.provider === "simulation") {
    doc.setTextColor(180, 0, 0);
    doc.text("SIMULATION — no real money was transferred.", 12, y + 4);
  }
  doc.save(`LogisLink-receipt-${input.reference}.pdf`);
}
