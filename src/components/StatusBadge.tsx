import { Badge } from "@/components/ui/badge";
import { SHIPMENT_STATUS_META } from "@/lib/logistics";
import { cn } from "@/lib/utils";

const TONE_CLASSES: Record<string, string> = {
  muted: "bg-muted text-muted-foreground border-transparent",
  info: "bg-info/12 text-info border-info/25",
  warning: "bg-warning/15 text-warning-foreground border-warning/30",
  success: "bg-success/12 text-success border-success/25",
  destructive: "bg-destructive/12 text-destructive border-destructive/25",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const meta = SHIPMENT_STATUS_META[status] ?? { label: status, tone: "muted" as const };
  return (
    <Badge variant="outline" className={cn("font-medium", TONE_CLASSES[meta.tone], className)}>
      {meta.label}
    </Badge>
  );
}

export function VerificationBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    verified: TONE_CLASSES["success"]!,
    pending: TONE_CLASSES["warning"]!,
    rejected: TONE_CLASSES["destructive"]!,
    unverified: TONE_CLASSES["muted"]!,
  };
  return (
    <Badge variant="outline" className={cn("capitalize font-medium", map[status])}>
      {status}
    </Badge>
  );
}
