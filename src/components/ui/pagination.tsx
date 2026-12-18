"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/utils";

/**
 * Page position and previous/next controls for server-paged lists. `total` is the full count the server reports; the component
 * never pages client-side data it has not been given. The range is announced politely when it changes.
 */
export function Pagination({ page, pageSize, total, onPageChange, className, noun = "records" }: { page: number; pageSize: number; total: number; onPageChange: (page: number) => void; className?: string; noun?: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav aria-label="Pagination" className={cn("flex items-center justify-between gap-3 text-sm text-fg-secondary", className)}>
      <p aria-live="polite" className="tabular">{from.toLocaleString("en-GB")} to {to.toLocaleString("en-GB")} of {total.toLocaleString("en-GB")} {noun}</p>
      <div className="flex items-center gap-1">
        <span className="mr-1 hidden text-fg-muted sm:inline tabular">Page {page} of {pages}</span>
        <Button variant="secondary" size="icon-sm" aria-label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}><ChevronLeft /></Button>
        <Button variant="secondary" size="icon-sm" aria-label="Next page" disabled={page >= pages} onClick={() => onPageChange(page + 1)}><ChevronRight /></Button>
      </div>
    </nav>
  );
}
