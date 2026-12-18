"use client";
import * as React from "react";
import { ToggleGroup } from "radix-ui";
import { cn } from "@/lib/utils";

export type Segment<T extends string> = { value: T; label: React.ReactNode; "aria-label"?: string };

/** A single-choice switch between views (Day, Week, Month; By officer, By site). Keyboard: arrow keys move, a choice is always kept. */
export function SegmentedControl<T extends string>({ value, onValueChange, items, label, size = "md", className }: { value: T; onValueChange: (value: T) => void; items: readonly Segment<T>[]; label: string; size?: "sm" | "md"; className?: string }) {
  return (
    <ToggleGroup.Root type="single" value={value} onValueChange={(next) => { if (next) onValueChange(next as T); }} aria-label={label} className={cn("inline-flex gap-0.5 rounded-md bg-surface-sunken p-0.5", className)}>
      {items.map((item) => (
        <ToggleGroup.Item key={item.value} value={item.value} aria-label={item["aria-label"]} className={cn("rounded-[5px] px-3 font-medium text-fg-secondary transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-focus data-[state=on]:bg-surface-raised data-[state=on]:text-fg data-[state=on]:shadow-xs", size === "sm" ? "h-6 text-xs" : "h-7 text-sm", "max-sm:h-9")}>
          {item.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
