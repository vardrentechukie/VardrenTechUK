"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useVardren } from "../store";

/** Screen header for pushed screens: back, title, optional subtitle and actions. */
export function ScreenHeader({ title, subtitle, actions, back = true }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; back?: boolean }) {
  const { nav, stack } = useVardren();
  return (
    <div className="soft-panel sticky top-2 z-20 mx-3 mt-2 flex min-h-14 items-center gap-1 px-2">
      {back && stack.length > 1 && (
        <button onClick={nav.pop} className="soft-pill grid size-10 place-items-center text-fg" aria-label="Back"><ChevronLeft className="size-5" /></button>
      )}
      <div className={cn("min-w-0 flex-1", (!back || stack.length <= 1) && "pl-2")}>
        <h1 className="truncate text-md font-semibold leading-tight">{title}</h1>
        {subtitle && <p className="truncate text-xs text-fg-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-1 pr-1">{actions}</div>}
    </div>
  );
}

export function Body({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("grid min-w-0 content-start gap-4 p-4 [&>*]:min-w-0", className)}>{children}</div>;
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-base font-semibold text-fg">{children}</h2>
      {action}
    </div>
  );
}

export function ListRow({ icon: Icon, title, meta, right, onClick, tone }: { icon?: React.ElementType; title: React.ReactNode; meta?: React.ReactNode; right?: React.ReactNode; onClick?: () => void; tone?: "critical" | "warning" }) {
  const Comp: React.ElementType = onClick ? "button" : "div";
  return (
    <Comp onClick={onClick} className={cn("flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left", onClick && "hover:bg-surface-hover")}>
      {Icon && <span className={cn("grid size-10 shrink-0 place-items-center rounded-2xl bg-primary-subtle text-primary ", tone === "critical" && "bg-critical-subtle text-critical-text", tone === "warning" && "bg-warning-subtle text-warning-text")}><Icon className="size-[18px]" /></span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-fg">{title}</span>
        {meta && <span className="block truncate text-xs text-fg-muted">{meta}</span>}
      </span>
      {right}
      {onClick && <ChevronRight className="size-4 shrink-0 text-fg-muted" />}
    </Comp>
  );
}

export function Group({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("divide-y divide-border overflow-hidden soft-card", className)}>{children}</div>;
}

export function KV({ k, v, mono }: { k: string; v: React.ReactNode; mono?: boolean }) {
  return (
    <div className="grid grid-cols-[120px_1fr] gap-3 px-3.5 py-2.5 text-sm">
      <dt className="text-fg-muted">{k}</dt>
      <dd className={cn("min-w-0 text-fg", mono && "font-mono text-[13px]")}>{v}</dd>
    </div>
  );
}

export function Chips<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { id: T; label: string; count?: number }[] }) {
  return (
    <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5">
      {options.map((o) => (
        <button key={o.id} onClick={() => onChange(o.id)} aria-pressed={value === o.id}
          className={cn("inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium", value === o.id ? "bg-primary text-primary-foreground shadow-xs" : "soft-pill text-fg-secondary")}>
          {o.label}{o.count !== undefined && <span className="text-xs opacity-70 tabular">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}
