import * as React from "react";
import { cn } from "@/lib/utils";

export const inputBase =
  "w-full rounded-xl border border-border-strong bg-surface-raised px-3.5 text-md text-fg placeholder:text-fg-muted transition-colors focus-visible:border-focus focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-focus/30 disabled:cursor-not-allowed disabled:bg-surface-sunken disabled:text-fg-disabled aria-[invalid=true]:border-critical sm:text-sm";

export function Input({ className, type = "text", ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input type={type} data-slot="input" className={cn(inputBase, "h-11 sm:h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(inputBase, "min-h-28 py-2.5 leading-relaxed", className)} {...props} />;
}
