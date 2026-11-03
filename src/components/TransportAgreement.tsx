import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Download, FileSignature, Loader2, ShieldCheck } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { contractSignatureImages, ensureContract, signContract } from "@/lib/contracts.functions";
import { useAccount } from "@/hooks/useAccount";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export function TransportAgreement({ shipmentId }: { shipmentId: string }) {
  const { user, profile } = useAccount();
  const queryClient = useQueryClient();
  const load = useServerFn(ensureContract);
  const sign = useServerFn(signContract);
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [expanded, setExpanded] = useState(false);
  const [password, setPassword] = useState("");
  const images = useServerFn(contractSignatureImages);
  const [downloading, setDownloading] = useState(false);

  const contractQuery = useQuery({
    queryKey: ["contract", shipmentId],
    queryFn: () => load({ data: { shipmentId } }),
    retry: false,
  });

  const signMutation = useMutation({
    mutationFn: () => sign({ data: { shipmentId, fullName: fullName.trim(), password } }),
    onSuccess: () => {
      toast.success("Agreement signed");
      setPassword("");
      void queryClient.invalidateQueries({ queryKey: ["contract", shipmentId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (contractQuery.isError) {
    return (
      <section className="surface-panel p-5 text-sm text-muted-foreground">
        <h2 className="font-display text-base font-semibold text-foreground">Transport agreement</h2>
        <p className="mt-2">{(contractQuery.error as Error).message}</p>
      </section>
    );
  }

  const contract = contractQuery.data;
  if (!contract) {
    return (
      <section className="surface-panel p-5">
        <Loader2 className="size-4 animate-spin text-muted-foreground" />
      </section>
    );
  }

  const isCustomer = contract.customer_id === user?.id;
  const isTransporter = contract.transporter_id === user?.id;
  const mySignature = isCustomer ? contract.customer_signed_at : contract.transporter_signed_at;
  const bothSigned = Boolean(contract.customer_signed_at && contract.transporter_signed_at);

  async function downloadPdf() {
    if (!contract) return;
    setDownloading(true);
    try {
      const sigs = await images({ data: { shipmentId } });
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      doc.setFontSize(10);
      const lines = doc.splitTextToSize(contract.terms, 180) as string[];
      let y = 15;
      for (const line of lines) {
        if (y > 280) { doc.addPage(); y = 15; }
        doc.text(line, 15, y);
        y += 5;
      }
      if (y > 230) { doc.addPage(); y = 15; }
      y += 8;
      const block = (label: string, name: string | null, at: string | null, img: string | null, x: number) => {
        doc.setFontSize(9);
        doc.text(label, x, y);
        if (img) doc.addImage(img, "PNG", x, y + 2, 60, 18);
        doc.text(name ?? "", x, y + 25);
        doc.text(at ? new Date(at).toLocaleString("en-GB") : "", x, y + 30);
      };
      block("CUSTOMER", contract.customer_name, contract.customer_signed_at, sigs.customer, 15);
      block("TRANSPORTER", contract.transporter_name, contract.transporter_signed_at, sigs.transporter, 110);
      doc.save(`LogisLink-agreement-${contract.reference}.pdf`);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section className="surface-panel space-y-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold">Transport agreement</h2>
          <p className="text-xs text-muted-foreground">
            Contract of carriage {contract.reference} — binding once both parties sign.
          </p>
        </div>
        <Badge variant="outline" className={bothSigned ? "border-success/30 bg-success/10 text-success" : ""}>
          {bothSigned ? "Signed" : "Awaiting signatures"}
        </Badge>
      </div>

      <div
        className={`whitespace-pre-line rounded-lg border bg-muted/30 p-4 text-xs leading-relaxed ${
          expanded ? "" : "max-h-48 overflow-hidden"
        }`}
      >
        {contract.terms}
      </div>
      <button
        type="button"
        className="text-xs font-medium text-primary hover:underline"
        onClick={() => setExpanded((value) => !value)}
      >
        {expanded ? "Show less" : "Read full agreement"}
      </button>

      <div className="grid gap-3 sm:grid-cols-2">
        <SignatureBox
          role="Customer"
          name={contract.customer_name}
          signedAt={contract.customer_signed_at}
        />
        <SignatureBox
          role="Transporter"
          name={contract.transporter_name}
          signedAt={contract.transporter_signed_at}
        />
      </div>

      {(isCustomer || isTransporter) && !mySignature && (
        <div className="space-y-2 rounded-lg border border-dashed p-4">
          <Label htmlFor="signature">Type your full legal name to sign</Label>
          <Input
            id="signature"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="e.g. Asha John Mkumbo"
          />
          {!profile?.signature_path ? (
            <p className="text-xs text-destructive">
              Upload your signature in <Link to="/profile" className="underline">Account settings</Link> before signing.
            </p>
          ) : null}
          <Label htmlFor="sign-password">Enter your account password to confirm</Label>
          <Input id="sign-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button
            className="w-full"
            disabled={fullName.trim().length < 3 || !password || !profile?.signature_path || signMutation.isPending}
            onClick={() => signMutation.mutate()}
          >
            {signMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileSignature className="size-4" />
            )}
            Sign agreement
          </Button>
        </div>
      )}

      {bothSigned && (
        <p className="flex items-center gap-2 text-sm text-success">
          <ShieldCheck className="size-4" /> Both parties signed — this journey is under contract.
        </p>
      )}
      {bothSigned && (
        <Button variant="outline" className="w-full" onClick={() => void downloadPdf()} disabled={downloading}>
          {downloading ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} Download signed agreement (PDF)
        </Button>
      )}
    </section>
  );
}

function SignatureBox({
  role,
  name,
  signedAt,
}: {
  role: string;
  name: string | null;
  signedAt: string | null;
}) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{role}</p>
      <p className="font-display text-base italic">{name ?? "Not signed"}</p>
      <p className="text-xs text-muted-foreground">
        {signedAt ? new Date(signedAt).toLocaleString("en-GB") : "Awaiting signature"}
      </p>
    </div>
  );
}
