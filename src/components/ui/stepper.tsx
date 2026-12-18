import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type Step = { id: string; label: string; hint?: string };

/**
 * Progress through a guided form (incident report, statement, onboarding). State is shown with an icon and text, not colour alone.
 * Horizontal by default; `compact` shows only "Step 2 of 5 · Details" for narrow mobile headers.
 */
export function Stepper({ steps, current, compact, className }: { steps: readonly Step[]; current: string; compact?: boolean; className?: string }) {
  const index = Math.max(0, steps.findIndex((step) => step.id === current));
  if (compact) {
    return (
      <div className={cn("grid gap-1.5", className)}>
        <p className="text-xs text-fg-muted"><span className="tabular">Step {index + 1} of {steps.length}</span> · <span className="font-medium text-fg">{steps[index]?.label}</span></p>
        <div className="flex gap-1" aria-hidden>{steps.map((step, i) => <span key={step.id} className={cn("h-1 flex-1 rounded-full", i <= index ? "bg-primary" : "bg-surface-sunken")} />)}</div>
      </div>
    );
  }
  return (
    <ol className={cn("flex items-center gap-2 text-sm", className)} aria-label="Progress">
      {steps.map((step, i) => {
        const done = i < index, active = i === index;
        return (
          <li key={step.id} aria-current={active ? "step" : undefined} className="flex min-w-0 flex-1 items-center gap-2">
            <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border text-xs font-medium", done && "border-primary bg-primary text-primary-foreground", active && "border-primary text-fg", !done && !active && "border-border-strong text-fg-muted")}>
              {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
              {done && <span className="sr-only">Completed</span>}
            </span>
            <span className={cn("truncate", active ? "font-medium text-fg" : "text-fg-muted")}>{step.label}</span>
            {i < steps.length - 1 && <span className="h-px min-w-3 flex-1 bg-border" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
