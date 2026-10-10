import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { PenLine, Upload, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/useAccount";
import { Button } from "@/components/ui/button";

/** Draw or upload the account's handwritten signature (stored privately). */
export function SignaturePad({ onSaved }: { onSaved?: () => void }) {
  const { user, profile, refresh } = useAccount();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!profile?.signature_path) return;
    void supabase.storage
      .from("signatures")
      .createSignedUrl(profile.signature_path, 600)
      .then(({ data }) => setPreview(data?.signedUrl ?? null));
  }, [profile?.signature_path]);

  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = canvasRef.current!.getContext("2d")!;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#111";
    const p = point(event);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    drawing.current = true;
    canvasRef.current!.setPointerCapture(event.pointerId);
  }

  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = canvasRef.current!.getContext("2d")!;
    const p = point(event);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    setDirty(true);
  }

  function clear() {
    const canvas = canvasRef.current!;
    canvas.getContext("2d")!.clearRect(0, 0, canvas.width, canvas.height);
    setDirty(false);
  }

  async function save(blob: Blob) {
    if (!user) return;
    setBusy(true);
    const path = `${user.id}/signature-${Date.now()}.png`;
    const { error } = await supabase.storage.from("signatures").upload(path, blob, { contentType: blob.type || "image/png" });
    if (!error) {
      const { error: updateError } = await supabase.from("profiles").update({ signature_path: path }).eq("id", user.id);
      if (updateError) toast.error(updateError.message);
      else {
        toast.success("Signature saved");
        refresh();
        onSaved?.();
        clear();
      }
    } else toast.error(error.message);
    setBusy(false);
  }

  return (
    <div className="space-y-3">
      {preview && (
        <div className="rounded-lg border bg-card p-3">
          <p className="text-xs text-muted-foreground">Current signature</p>
          <img src={preview} alt="Your signature" className="h-16 object-contain" />
        </div>
      )}
      <canvas
        ref={canvasRef}
        width={600}
        height={180}
        className="h-36 w-full touch-none rounded-lg border border-dashed bg-card"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={() => (drawing.current = false)}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={!dirty || busy} onClick={() => canvasRef.current!.toBlob((b) => b && void save(b), "image/png")}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <PenLine className="size-4" />} Save drawn signature
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={clear} disabled={!dirty}>Clear</Button>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm">
          <Upload className="size-4" /> Upload image
          <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => e.target.files?.[0] && void save(e.target.files[0])} />
        </label>
      </div>
    </div>
  );
}
