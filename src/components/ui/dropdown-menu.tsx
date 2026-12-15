"use client";
import * as React from "react";
import { DropdownMenu as M } from "radix-ui";
import { cn } from "@/lib/utils";

export const DropdownMenu = M.Root;
export const DropdownMenuTrigger = M.Trigger;
export const DropdownMenuGroup = M.Group;

export function DropdownMenuContent({ className, ...props }: React.ComponentProps<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content sideOffset={4} className={cn("z-50 min-w-48 rounded-2xl border border-border bg-surface-raised p-1 shadow-overlay", className)} {...props} />
    </M.Portal>
  );
}
export function DropdownMenuItem({ className, tone, ...props }: React.ComponentProps<typeof M.Item> & { tone?: "critical" }) {
  return (
    <M.Item
      className={cn(
        "flex min-h-9 cursor-default select-none items-center gap-2 rounded-lg px-2.5 text-sm text-fg outline-none data-[highlighted]:bg-surface-hover data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:text-fg-muted",
        tone === "critical" && "text-critical-text [&_svg]:text-critical-text",
        className,
      )}
      {...props}
    />
  );
}
export function DropdownMenuLabel({ className, ...props }: React.ComponentProps<typeof M.Label>) {
  return <M.Label className={cn("px-2.5 py-1.5 text-2xs font-semibold uppercase tracking-wide text-fg-muted", className)} {...props} />;
}
export function DropdownMenuSeparator({ className, ...props }: React.ComponentProps<typeof M.Separator>) {
  return <M.Separator className={cn("-mx-1 my-1 h-px bg-border", className)} {...props} />;
}
