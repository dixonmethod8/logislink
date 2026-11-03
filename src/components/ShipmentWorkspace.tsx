import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, CheckCircle2, FileCheck2, FileUp, Loader2, ReceiptText, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/useAccount";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { formatTzs } from "@/lib/logistics";
import { useServerFn } from "@tanstack/react-start";
import { documentLink } from "@/lib/compliance.functions";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ShipmentReferences } from "@/components/ShipmentReferences";
import { downloadShipmentRecord } from "@/lib/shipment-export";
import { Package, Truck } from "lucide-react";
import { DocumentReview } from "@/components/DocumentReview";
import { canReviewDocument } from "@/lib/document-review-validation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Props = {
  shipmentId: string;
  status: string;
  journeyType: string;
  price: number | null;
  paid: boolean;
  isCustomer: boolean;
  reference: string;
  trackingCode: string | null;
  pickup: string;
  dropoff: string;
  cargo: string;
};

const JOURNEY_LABELS: Record<string, string> = {
  domestic: "Domestic Tanzania",
  regional_road: "Regional road corridor",
  sea: "Sea or lake freight",
  air: "Air freight",
  obtaining_goods: "Obtaining goods on behalf of customer",
};

export function ShipmentWorkspace({ shipmentId, status, journeyType, price, paid, isCustomer, reference, trackingCode, pickup, dropoff, cargo }: Props) {
  const { user, isAdmin } = useAccount();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [documentType, setDocumentType] = useState("supporting_evidence");
  const [uploading, setUploading] = useState(false);

  const requirements = useQuery({
    queryKey: ["shipment-requirements", shipmentId],
    queryFn: async () => {
      const { data, error } = await supabase.from("shipment_requirements").select("*").eq("shipment_id", shipmentId).order("created_at");
      if (error) throw error;
      return data;
    },
    refetchInterval: 15000,
  });

  const documents = useQuery({
    queryKey: ["shipment-documents", shipmentId],
    queryFn: async () => {
      const { data, error } = await supabase.from("shipment_documents").select("*").eq("shipment_id", shipmentId).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    refetchInterval: 15000,
  });

  const markRequirement = useMutation({
    mutationFn: async ({ id, complete }: { id: string; complete: boolean }) => {
      const { error } = await supabase.from("shipment_requirements").update({ status: complete ? "provided" : "needed" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["shipment-requirements", shipmentId] }),
  });

  async function upload(file: File) {
    if (!user) return;
    if (!title.trim()) {
      toast.error("Name the document before uploading");
      return;
    }
    setUploading(true);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const filePath = `${user.id}/${shipmentId}/documents/${Date.now()}-${safeName}`;
    const stored = await supabase.storage.from("cargo-photos").upload(filePath, file);
    if (stored.error) {
      setUploading(false);
      toast.error(stored.error.message);
      return;
    }
    const { error } = await supabase.from("shipment_documents").insert({
      shipment_id: shipmentId,
      uploaded_by: user.id,
      title: title.trim(),
      document_type: documentType,
      file_path: filePath,
      status: "uploaded",
      official_source: false,
    });
    setUploading(false);
    if (error) {
      await supabase.storage.from("cargo-photos").remove([filePath]);
      toast.error(error.message);
      return;
    }
    setTitle("");
    toast.success("Evidence uploaded for shipment review");
    void queryClient.invalidateQueries({ queryKey: ["shipment-documents", shipmentId] });
  }

  const link = useServerFn(documentLink);
  async function downloadDoc(path: string) {
    try {
      const { url } = await link({ data: { bucket: "cargo-photos", path } });
      window.open(url, "_blank", "noopener");
    } catch (error) {
      toast.error((error as Error).message);
    }
  }

  const needed = (requirements.data ?? []).filter((item) => item.status === "needed").length;
  const documentsKnown = !requirements.isPending && !requirements.error && (requirements.data?.length ?? 0) > 0;
  const corrections = (documents.data ?? []).filter((item) => item.status === "needs_correction").length;
  const pendingReviews = (documents.data ?? []).filter((item) => item.file_path && !item.reviewed_at).length;
  const nextAction = corrections ? "Upload corrected evidence for the document review" : status === "draft" ? "Complete and publish your shipment request" : status === "requested" || status === "quoted" ? "Compare transporter quotes" : status === "assigned" && !paid ? "Pay and sign the transport agreement" : !documentsKnown ? "Review the shipment requirements" : needed > 0 ? "Provide the remaining journey evidence" : pendingReviews ? "Review the uploaded shipment evidence" : status === "delivered" ? "Journey complete" : "Follow the live journey and handovers";

  return <section className="space-y-4">
    <div className="surface-panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Next action</p>
          <h2 className="mt-1 font-display text-lg font-semibold">{nextAction}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{JOURNEY_LABELS[journeyType] ?? journeyType}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <State label="Transport" value={status.replaceAll("_", " ")} done={status === "delivered"} />
          <State label="Documents" value={corrections ? `${corrections} corrections` : !documentsKnown ? "review needed" : needed ? `${needed} needed` : pendingReviews ? `${pendingReviews} to review` : "provided"} done={documentsKnown && needed === 0 && corrections === 0 && pendingReviews === 0} />
          <State label="Payment" value={paid ? "confirmed" : "not confirmed"} done={paid} />
          <State label="Delivery" value={status === "delivered" ? "confirmed" : "pending"} done={status === "delivered"} />
        </div>
      </div>
    </div>

    <Tabs defaultValue="documents">
      <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4"><TabsTrigger value="documents" className="gap-2 py-3"><FileCheck2 className="size-4" /> Documents</TabsTrigger><TabsTrigger value="transport" className="gap-2 py-3"><Truck className="size-4" /> Transport</TabsTrigger><TabsTrigger value="bills" className="gap-2 py-3"><ReceiptText className="size-4" /> Bills</TabsTrigger><TabsTrigger value="delivery" className="gap-2 py-3"><Package className="size-4" /> Delivery</TabsTrigger></TabsList>
      <TabsContent value="documents" className="space-y-5 pt-4">
      <div className="flex justify-end"><Button variant="outline" size="sm" disabled={requirements.isPending || documents.isPending || Boolean(requirements.error || documents.error)} onClick={() => void downloadShipmentRecord({ reference, trackingCode, status, pickup, dropoff, cargo, requirements: requirements.data ?? [], documents: documents.data ?? [] })}><Download className="size-4" /> Download shipment record</Button></div>
      {(requirements.error || documents.error) && <p role="alert" className="text-sm text-destructive">Could not load the shipment evidence. Please try again.</p>}
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold"><FileCheck2 className="size-4" /> Journey requirements</h2>
        <p className="mt-1 text-xs text-muted-foreground">LogisLink guidance supports preparation. Only the issuing authority can grant an official permit or release.</p>
        <ul className="mt-4 space-y-3">
          {(requirements.data ?? []).map((item) => <li key={item.id} className="rounded-lg border p-3">
            <div className="flex items-start justify-between gap-3">
              <div><p className="text-sm font-medium">{item.title}</p>{item.guidance && <p className="mt-1 text-xs text-muted-foreground">{item.guidance}</p>}</div>
              <Badge variant="outline">{item.status === "provided" ? "Provided" : "Needed"}</Badge>
            </div>
            {isCustomer && <Button size="sm" variant="ghost" className="mt-2" onClick={() => markRequirement.mutate({ id: item.id, complete: item.status !== "provided" })}>
              <CheckCircle2 className="size-4" /> {item.status === "provided" ? "Mark needed" : "Mark provided"}
            </Button>}
          </li>)}
          {(requirements.data?.length ?? 0) === 0 && <li className="text-sm text-muted-foreground">Requirements have not been recorded. A review is needed; this is not confirmation that cargo is unrestricted.</li>}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold"><FileUp className="size-4" /> Shipment documents</h2>
        <p className="mt-1 text-xs text-muted-foreground">Uploads are evidence for review, not official permits or government verification.</p>
        <div className="mt-4 grid gap-3">
          <div className="space-y-1.5"><Label htmlFor="doc-title">Document name</Label><Input id="doc-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Invoice, delivery note, permit copy…" /></div>
          <div className="space-y-1.5"><Label htmlFor="doc-type">Type</Label><Select value={documentType} onValueChange={setDocumentType}><SelectTrigger id="doc-type"><SelectValue /></SelectTrigger><SelectContent>{([["supporting_evidence", "Supporting evidence"], ["invoice", "Invoice / ownership evidence"], ["permit_copy", "Permit copy"], ["customs_record", "Customs / release evidence"], ["delivery_note", "Delivery evidence"], ["driver_vehicle", "Driver / vehicle evidence"]] as const).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
          <Input type="file" accept="image/*,application/pdf" disabled={uploading} onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); }} />
          {uploading && <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /> Uploading privately…</p>}
        </div>
        <ul className="mt-4 divide-y text-sm">
          {(documents.data ?? []).map((item) => <li key={item.id} className="space-y-2 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3"><span className="min-w-0 break-words">{item.title}<span className="block text-xs text-muted-foreground">{item.document_type.replaceAll("_", " ")}{item.external_reference && ` · ${item.external_reference}`}</span></span><span className="flex flex-wrap items-center gap-2"><Badge variant="outline">{item.status === "needs_correction" ? "Needs correction" : item.status === "reviewed" ? "Evidence reviewed" : item.external_reference ? "Unverified reference" : "Awaiting review"}</Badge>{item.file_path && <Button size="sm" variant="ghost" aria-label={`Download ${item.title}`} onClick={() => item.file_path && void downloadDoc(item.file_path)}><Download className="size-4" /></Button>}</span></div>
            {item.reviewed_at && <div className="space-y-1 text-xs text-muted-foreground"><p className="break-words">{item.review_note}</p><p>Reviewed {new Date(item.reviewed_at).toLocaleString("en-GB")} · {item.reviewed_by === user?.id ? "You" : "Another authorized reviewer"}</p></div>}
            {item.status === "needs_correction" && item.uploaded_by === user?.id && <p className="text-xs text-destructive">Upload a corrected copy as a new document; the previous review stays on record.</p>}
            {item.file_path && !item.reviewed_at && user && canReviewDocument(true, isAdmin, item.uploaded_by, user.id) && <DocumentReview documentId={item.id} shipmentId={shipmentId} />}
          </li>)}
          {(documents.data?.length ?? 0) === 0 && <li className="py-3 text-muted-foreground">No documents uploaded yet.</li>}
        </ul>
      </section>
    </div>
    <ShipmentReferences shipmentId={shipmentId} />
    </TabsContent>
    <TabsContent value="transport" className="space-y-3 py-5"><h3 className="font-display font-semibold">{status.replaceAll("_", " ")}</h3><p className="text-sm">{pickup} → {dropoff}</p><p className="text-sm text-muted-foreground">{cargo}</p><Button variant="outline" onClick={() => document.getElementById("shipment-tracking")?.scrollIntoView({ behavior: "smooth" })}><Truck className="size-4" /> View map and timeline</Button></TabsContent>
    <TabsContent value="bills" className="py-4">

    <section className="space-y-3">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold"><ReceiptText className="size-4" /> Bill centre</h2>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm"><span className="text-muted-foreground">Transport charge payable to the assigned transporter through LogisLink</span><span className="font-display text-lg font-semibold">{formatTzs(price)}</span></div>
      <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><ShieldAlert className="size-3.5" /> Payment status is kept separate from transport progress. LogisLink does not present an unconfirmed payment as paid.</p>
    </section>
    </TabsContent>
    <TabsContent value="delivery" className="space-y-3 py-5"><h3 className="font-display font-semibold">{status === "delivered" ? "Delivery recorded" : "Delivery pending"}</h3><p className="text-sm text-muted-foreground">{status === "delivered" ? "Review the handover evidence and tracking timeline. Report any mismatch before treating goods as received." : "The transporter’s delivery scan and supporting evidence will appear in the same shipment timeline."}</p><Button variant="outline" onClick={() => document.getElementById("shipment-tracking")?.scrollIntoView({ behavior: "smooth" })}><Package className="size-4" /> View delivery evidence</Button></TabsContent>
    </Tabs>
  </section>;
}

function State({ label, value, done }: { label: string; value: string; done: boolean }) {
  return <div className="min-w-28 rounded-lg border p-2"><p className="text-muted-foreground">{label}</p><p className={done ? "mt-0.5 font-medium text-success" : "mt-0.5 font-medium capitalize"}>{value}</p></div>;
}