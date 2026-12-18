import * as React from "react";
import { AlertOctagon, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export type BannerTone = "info" | "success" | "warning" | "critical";
const config: Record<BannerTone, { Icon: React.ElementType; box: string; label: string }> = {
  info: { Icon: Info, box: "border-border bg-primary-subtle text-primary-subtle-foreground", label: "Information" },
  success: { Icon: CheckCircle2, box: "border-success/30 bg-success-subtle text-success-subtle-foreground", label: "Success" },
  warning: { Icon: AlertTriangle, box: "border-warning/40 bg-warning-subtle text-warning-subtle-foreground", label: "Warning" },
  critical: { Icon: AlertOctagon, box: "border-critical/40 bg-critical-subtle text-critical-subtle-foreground", label: "Critical" },
};

/**
 * An inline message. Tone is carried by an icon and a visually hidden label as well as colour. Critical banners use role="alert";
 * the rest use role="status" so assistive technology announces them without interrupting.
 */
export function Banner({ tone = "info", title, children, action, className }: { tone?: BannerTone; title?: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  const { Icon, box, label } = config[tone];
  return (
    <div role={tone === "critical" ? "alert" : "status"} className={cn("flex items-start gap-3 rounded-md border px-3 py-2.5 text-sm", box, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <span className="sr-only">{label}: </span>
        {title && <p className="font-medium">{title}</p>}
        {children && <div className={cn(title && "mt-0.5", "text-fg-secondary")}>{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
