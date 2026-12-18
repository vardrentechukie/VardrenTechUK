import * as React from "react";
import { cn } from "@/lib/utils";

/** A keyboard shortcut hint such as Ctrl K. Decorative help text: the action must also be reachable without it. */
export function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return <kbd className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded border border-border-strong bg-surface-sunken px-1 font-mono text-2xs text-fg-secondary", className)} {...props} />;
}
