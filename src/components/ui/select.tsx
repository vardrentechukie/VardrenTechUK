"use client";
import * as React from "react";
import { Select as S } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const Select = S.Root;
export const SelectValue = S.Value;
export const SelectGroup = S.Group;

export function SelectTrigger({ className, children, ...props }: React.ComponentProps<typeof S.Trigger>) {
  return (
    <S.Trigger
      className={cn(
        "flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-border-strong bg-surface-raised px-3.5 text-md text-fg data-[placeholder]:text-fg-muted focus-visible:border-focus sm:h-10 sm:text-sm aria-[invalid=true]:border-critical",
        className,
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
      <S.Icon asChild>
        <ChevronDown className="size-4 text-fg-muted" />
      </S.Icon>
    </S.Trigger>
  );
}

export function SelectContent({ className, children, ...props }: React.ComponentProps<typeof S.Content>) {
  return (
    <S.Portal>
      <S.Content
        position="popper"
        sideOffset={4}
        className={cn(
          "z-50 max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-2xl border border-border bg-surface-raised shadow-overlay",
          className,
        )}
        {...props}
      >
        <S.Viewport className="p-1">{children}</S.Viewport>
      </S.Content>
    </S.Portal>
  );
}

export function SelectItem({ className, children, ...props }: React.ComponentProps<typeof S.Item>) {
  return (
    <S.Item
      className={cn(
        "relative flex min-h-10 cursor-default select-none items-center rounded-sm py-2 pl-8 pr-3 text-sm text-fg outline-none data-[highlighted]:bg-surface-hover data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      <S.ItemIndicator className="absolute left-2.5">
        <Check className="size-4 text-primary" />
      </S.ItemIndicator>
      <S.ItemText>{children}</S.ItemText>
    </S.Item>
  );
}

export function SelectLabel({ className, ...props }: React.ComponentProps<typeof S.Label>) {
  return <S.Label className={cn("px-3 py-1.5 text-2xs font-semibold uppercase tracking-wide text-fg-muted", className)} {...props} />;
}
