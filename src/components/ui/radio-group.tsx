"use client";
import * as React from "react";
import { RadioGroup as R } from "radix-ui";
import { cn } from "@/lib/utils";

export function RadioGroup({ className, ...props }: React.ComponentProps<typeof R.Root>) {
  return <R.Root className={cn("grid gap-2", className)} {...props} />;
}

/** A radio with its label. The whole row is the click target (44px on touch). */
export function RadioItem({ className, label, hint, id, ...props }: Omit<React.ComponentProps<typeof R.Item>, "children"> & { label: React.ReactNode; hint?: React.ReactNode }) {
  const generated = React.useId();
  const itemId = id ?? generated;
  return (
    <div className={cn("flex min-h-11 items-start gap-3 rounded-md px-1 py-2 sm:min-h-8 sm:py-1.5", className)}>
      <R.Item
        id={itemId}
        className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-border-strong bg-surface-raised text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus data-[state=checked]:border-primary disabled:opacity-50 sm:size-4"
        {...props}
      >
        <R.Indicator className="size-2.5 rounded-full bg-primary sm:size-2" />
      </R.Item>
      <label htmlFor={itemId} className="grid cursor-pointer gap-0.5 text-sm text-fg">
        {label}
        {hint && <span className="text-xs text-fg-muted">{hint}</span>}
      </label>
    </div>
  );
}
