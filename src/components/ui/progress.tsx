import * as React from "react";
import { cn } from "@/lib/utils";

/** Determinate progress. Always give it a label; the percentage is also in text for screen readers. */
export function Progress({ value, max = 100, label, tone = "primary", className }: { value: number; max?: number; label: string; tone?: "primary" | "success" | "warning" | "critical"; className?: string }) {
  const percent = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0));
  const fill = { primary: "bg-primary", success: "bg-success", warning: "bg-warning", critical: "bg-critical" }[tone];
  return (
    <div className={cn("grid gap-1", className)}>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-valuetext={`${Math.round(percent)}%`} className="h-1.5 overflow-hidden rounded-full bg-surface-sunken">
        <div className={cn("h-full rounded-full transition-[width] duration-(--duration-base)", fill)} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
