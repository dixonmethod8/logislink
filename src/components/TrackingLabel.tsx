import { useEffect, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";
import { Printer } from "lucide-react";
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

  return (
    <section className="surface-panel space-y-4 p-5 print:border print:shadow-none">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold">Consignment label</h2>
          <p className="text-xs text-muted-foreground">
            Print and attach to the packaging. Every transporter scans this code at handover.
          </p>
        </div>
        <Button variant="outline" size="sm" className="print:hidden" onClick={() => window.print()}>
          <Printer className="size-4" /> Print
        </Button>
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
