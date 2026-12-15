import * as React from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Ref } from "@/components/ui/ref";

/**
 * Operational record summary used in lists, search results and feeds.
 * Always states the record type and reference so officers can tell
 * an incident from a sighting at a glance.
 */
export function RecordCard({
  icon: Icon,
  type,
  reference,
  title,
  meta,
  badges,
  children,
  href,
  onClick,
  accent,
  className,
}: {
  icon: React.ElementType;
  type: string;
  reference: string;
  title: string;
  meta?: React.ReactNode;
  badges?: React.ReactNode;
  children?: React.ReactNode;
  href?: string;
  onClick?: () => void;
  accent?: "critical" | "warning" | "info";
  className?: string;
}) {
  const interactive = Boolean(href || onClick);
  const Comp: React.ElementType = href ? "a" : onClick ? "button" : "div";
  return (
    <Comp
      href={href}
      onClick={onClick}
      className={cn(
        "group relative flex w-full gap-3 rounded-2xl border border-border bg-surface-raised p-3.5 shadow-xs text-left",
        interactive && "transition-colors hover:border-border-strong hover:bg-surface-hover/50",
        className,
      )}
    >
      {accent && (
        <span
          aria-hidden
          className={cn("absolute inset-y-3 left-0 w-[3px] rounded-r-full", {
            critical: "bg-critical",
            warning: "bg-warning",
            info: "bg-primary",
          }[accent])}
        />
      )}
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-neutral-subtle text-fg-secondary">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-2xs font-semibold uppercase tracking-wide text-fg-muted">
          {type}
          <span aria-hidden>·</span>
          <Ref className="normal-case tracking-normal">{reference}</Ref>
        </span>
        <span className="mt-0.5 block truncate text-base font-semibold text-fg">{title}</span>
        {meta && <span className="mt-0.5 block text-sm text-fg-muted">{meta}</span>}
        {badges && <span className="mt-2 flex flex-wrap gap-1.5">{badges}</span>}
        {children}
      </span>
      {interactive && <ChevronRight className="mt-3 size-4 shrink-0 text-fg-muted group-hover:text-fg" aria-hidden />}
    </Comp>
  );
}
