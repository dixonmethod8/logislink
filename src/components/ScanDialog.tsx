import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, LocateFixed, ScanLine } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/useAccount";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type ScanType = "pickup" | "handover" | "delivery" | "checkpoint";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shipmentId: string;
  legId: string | null;
  expectedCode: string;
  scanType: ScanType;
  onDone: () => void;
};

type BarcodeDetectorInstance = {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
};

export function ScanDialog({
  open,
  onOpenChange,
  shipmentId,
  legId,
  expectedCode,
  scanType,
  onDone,
}: Props) {
  const { user } = useAccount();
  const [code, setCode] = useState("");
  const [location, setLocation] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!open) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setCameraOn(false);
      setCode("");
      setLocation(null);
    }
  }, [open]);

  useEffect(() => {
    if (!cameraOn || !videoRef.current) return;
    const Detector = (window as unknown as { BarcodeDetector?: new (options: { formats: string[] }) => BarcodeDetectorInstance }).BarcodeDetector;
    if (!Detector) return;
    const detector = new Detector({ formats: ["qr_code", "code_128"] });
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;
      void detector.detect(video).then((results) => {
        const value = results[0]?.rawValue;
        if (value) setCode(value);
      }).catch(() => undefined);
    }, 700);
    return () => window.clearInterval(timer);
  }, [cameraOn]);

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("Camera scanning is unavailable on this device. Enter the code manually.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setCameraOn(true);
      window.setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 0);
    } catch {
      toast.error("Camera permission was not granted. Enter the code manually.");
    }
  }

  function captureLocation() {
    if (!navigator.geolocation) {
      toast.error("Location is unavailable on this device");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
        setBusy(false);
      },
      () => {
        toast.error("Allow location access to record this handover");
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 15000 },
    );
  }

  async function confirmScan() {
    if (!user || !legId) return;
    if (code.trim().toUpperCase() !== expectedCode.trim().toUpperCase()) {
      toast.error("This code does not match the shipment label");
      return;
    }
    if (!location) {
      toast.error("Capture your current location before confirming");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("handover_scans").insert({
      shipment_id: shipmentId,
      leg_id: legId,
      scanned_by: user.id,
      scan_type: scanType,
      code: code.trim().toUpperCase(),
      lat: location.lat,
      lng: location.lng,
      device_label: navigator.userAgent.slice(0, 120),
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Handover recorded on the shipment timeline");
    onDone();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ScanLine className="size-5" /> Record {scanType}</DialogTitle>
          <DialogDescription>Scan the attached label or enter its master tracking code, then capture this device’s location.</DialogDescription>
        </DialogHeader>

        {cameraOn ? (
          <video ref={videoRef} autoPlay playsInline muted className="aspect-video w-full rounded-lg bg-muted object-cover" />
        ) : (
          <Button type="button" variant="outline" onClick={() => void startCamera()}>
            <Camera className="size-4" /> Open camera scanner
          </Button>
        )}

        <div className="space-y-2">
          <Label htmlFor="scan-code">Master tracking code</Label>
          <Input id="scan-code" value={code} onChange={(event) => setCode(event.target.value)} placeholder={expectedCode} autoCapitalize="characters" />
        </div>

        <Button type="button" variant="outline" onClick={captureLocation} disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <LocateFixed className="size-4" />}
          {location ? `Location captured (±${Math.round(location.accuracy)} m)` : "Capture current location"}
        </Button>

        <DialogFooter>
          <Button type="button" onClick={() => void confirmScan()} disabled={busy || !code.trim() || !location}>
            {busy && <Loader2 className="size-4 animate-spin" />} Confirm scan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}