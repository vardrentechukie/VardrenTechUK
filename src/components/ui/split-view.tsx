"use client";
import * as React from "react";
import { X } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/utils";

/**
 * Master and detail layout. From `lg` the detail panel sits beside the list (width from --detail-panel-w); below it, the panel
 * covers the list as a full-height sheet with a back control, so nothing is squeezed. Focus moves into the panel when it opens
 * and returns to `returnFocusTo` (or the element that was focused) when it closes.
 */
export function SplitView({ list, detail, detailOpen, onCloseDetail, detailTitle, className }: { list: React.ReactNode; detail?: React.ReactNode; detailOpen: boolean; onCloseDetail: () => void; detailTitle: string; className?: string }) {
  const panelRef = React.useRef<HTMLElement>(null);
  const opener = React.useRef<HTMLElement | null>(null);
  React.useEffect(() => {
    if (detailOpen) { opener.current = document.activeElement as HTMLElement | null; panelRef.current?.focus(); }
    else if (opener.current) { opener.current.focus?.(); opener.current = null; }
  }, [detailOpen]);
  return (
    <div className={cn("relative flex min-h-0 flex-1", className)}>
      <div className={cn("min-w-0 flex-1 overflow-auto", detailOpen && "max-lg:hidden")}>{list}</div>
      {detailOpen && (
        <aside
          ref={panelRef}
          tabIndex={-1}
          aria-label={detailTitle}
          onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onCloseDetail(); } }}
          className="flex w-full shrink-0 flex-col overflow-hidden border-l border-border bg-surface outline-none lg:w-(--detail-panel-w)"
        >
          <header className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
            <h2 className="truncate text-sm font-medium">{detailTitle}</h2>
            <Button variant="ghost" size="icon-sm" aria-label="Close panel" onClick={onCloseDetail}><X /></Button>
          </header>
          <div className="min-h-0 flex-1 overflow-auto">{detail}</div>
        </aside>
      )}
    </div>
  );
}
