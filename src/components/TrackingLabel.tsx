import { useEffect, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  trackingCode: string;
  reference: string;
  pickup: string;
  dropoff: string;
  cargo: string;
  weightKg?: number | null;
};

/** Printable consignment label: master tracking code as Code128 barcode + QR for scanning. */
export function TrackingLabel({ trackingCode, reference, pickup, dropoff, cargo, weightKg }: Props) {
  const barcodeRef = useRef<SVGSVGElement | null>(null);
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    if (barcodeRef.current) {
      JsBarcode(barcodeRef.current, trackingCode, {
        format: "CODE128",
        displayValue: false,
        height: 56,
        margin: 0,
        lineColor: "currentColor",
      });
    }
    void QRCode.toDataURL(trackingCode, { margin: 1, width: 220 }).then(setQr);
  }, [trackingCode]);

  async function download() {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "mm", format: "a6", orientation: "landscape" });
    const canvas = document.createElement("canvas");
    JsBarcode(canvas, trackingCode, { format: "CODE128", displayValue: true, height: 60, margin: 4 });
    doc.setFontSize(9);
    doc.text("LOGISLINK — Master tracking", 6, 8);
    doc.setFontSize(16);
    doc.text(trackingCode, 6, 16);
    doc.setFontSize(8);
    doc.text(`Order ${reference}`, 6, 21);
    doc.addImage(canvas.toDataURL("image/png"), "PNG", 6, 25, 95, 28);
    if (qr) doc.addImage(qr, "PNG", 108, 4, 36, 36);
    const info = [`From: ${pickup}`, `To: ${dropoff}`, `Cargo: ${cargo}`, `Weight: ${weightKg ? `${weightKg} kg` : "As declared"}`];
    doc.text(doc.splitTextToSize(info.join("\n"), 135) as string[], 6, 60);
    doc.save(`LogisLink-label-${trackingCode}.pdf`);
  }

  return (
    <section className="surface-panel space-y-4 p-5 print:border print:shadow-none">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold">Consignment label</h2>
          <p className="text-xs text-muted-foreground">
            Print and attach to the packaging. Every transporter scans this code at handover.
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="size-4" /> Print
          </Button>
          <Button variant="outline" size="sm" onClick={() => void download()}>
            <Download className="size-4" /> Download
          </Button>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Master tracking</p>
            <p className="font-display text-xl font-bold tracking-wider">{trackingCode}</p>
            <p className="mt-1 text-xs text-muted-foreground">Order {reference}</p>
          </div>
          {qr && <img src={qr} alt={`QR code for ${trackingCode}`} className="size-24" />}
        </div>
        <svg ref={barcodeRef} className="mt-4 w-full" />
        <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">From</dt>
            <dd className="font-medium">{pickup}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">To</dt>
            <dd className="font-medium">{dropoff}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Cargo</dt>
            <dd className="font-medium">{cargo}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Weight</dt>
            <dd className="font-medium">{weightKg ? `${weightKg} kg` : "As declared"}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
