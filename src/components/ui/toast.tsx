"use client";
import * as React from "react";
import { AlertOctagon, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "info" | "success" | "warning" | "critical";
type Toast = { id: number; title: string; description?: string; tone: Tone; action?: { label: string; onClick: () => void } };

let listeners: ((t: Toast[]) => void)[] = [];
let toasts: Toast[] = [];
let seq = 0;
const emit = () => listeners.forEach((l) => l(toasts));

/** Fire an in-app notification. Critical toasts stay until dismissed. */
export function toast(t: Omit<Toast, "id" | "tone"> & { tone?: Tone }) {
  const item: Toast = { tone: "info", ...t, id: ++seq };
  toasts = [...toasts, item].slice(-4);
  emit();
  if (item.tone !== "critical") setTimeout(() => dismiss(item.id), 5000);
  return item.id;
}
export function dismiss(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

const icons = { info: Info, success: CheckCircle2, warning: AlertTriangle, critical: AlertOctagon };
const accent = { info: "text-primary", success: "text-success-text", warning: "text-warning-text", critical: "text-critical-text" };

export function Toaster() {
  const [items, setItems] = React.useState<Toast[]>([]);
  React.useEffect(() => {
    listeners.push(setItems);
    return () => { listeners = listeners.filter((l) => l !== setItems); };
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-3 top-3 z-[60] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-4 sm:top-4 sm:items-end">
      {items.map((t) => {
        const Icon = icons[t.tone];
        return (
          <div
            key={t.id}
            role={t.tone === "critical" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-border bg-surface-raised p-3.5 shadow-overlay",
              t.tone === "critical" && "border-critical/50",
            )}
          >
            <Icon className={cn("mt-0.5 size-5 shrink-0", accent[t.tone])} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-fg">{t.title}</p>
              {t.description && <p className="mt-0.5 text-sm text-fg-secondary">{t.description}</p>}
              {t.action && (
                <button onClick={() => { t.action!.onClick(); dismiss(t.id); }} className="mt-2 text-sm font-medium text-link hover:underline">
                  {t.action.label}
                </button>
              )}
            </div>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="-m-1 grid size-8 place-items-center rounded-sm text-fg-muted hover:bg-surface-hover">
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
