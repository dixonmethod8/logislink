import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { FileSignature, Loader2, ShieldCheck } from "lucide-react";
import { ensureContract, signContract } from "@/lib/contracts.functions";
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

  const contractQuery = useQuery({
    queryKey: ["contract", shipmentId],
    queryFn: () => load({ data: { shipmentId } }),
    retry: false,
  });

  const signMutation = useMutation({
    mutationFn: () => sign({ data: { shipmentId, fullName: fullName.trim() } }),
    onSuccess: () => {
      toast.success("Agreement signed");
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
          <Button
            className="w-full"
            disabled={fullName.trim().length < 3 || signMutation.isPending}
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
