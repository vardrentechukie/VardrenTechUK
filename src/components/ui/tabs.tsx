"use client";
import * as React from "react";
import { Tabs as T } from "radix-ui";
import { cn } from "@/lib/utils";

export const Tabs = T.Root;

export function TabsList({ className, variant = "line", ...props }: React.ComponentProps<typeof T.List> & { variant?: "line" | "segmented" }) {
  return (
    <T.List
      data-variant={variant}
      className={cn(
        "group/tabs flex items-center",
        variant === "line" && "gap-4 overflow-x-auto border-b border-border",
        variant === "segmented" && "inline-flex gap-0.5 rounded-full bg-surface-sunken p-1",
        className,
      )}
      {...props}
    />
  );
}

export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof T.Trigger>) {
  return (
    <T.Trigger
      className={cn(
        "inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap text-sm font-medium text-fg-muted transition-colors hover:text-fg [&_svg]:size-4",
        "group-data-[variant=line]/tabs:-mb-px group-data-[variant=line]/tabs:border-b-2 group-data-[variant=line]/tabs:border-transparent group-data-[variant=line]/tabs:data-[state=active]:border-primary group-data-[variant=line]/tabs:data-[state=active]:text-fg",
        "group-data-[variant=segmented]/tabs:min-h-8 group-data-[variant=segmented]/tabs:rounded-full group-data-[variant=segmented]/tabs:px-3.5 group-data-[variant=segmented]/tabs:data-[state=active]:bg-surface-raised group-data-[variant=segmented]/tabs:data-[state=active]:text-fg group-data-[variant=segmented]/tabs:data-[state=active]:shadow-xs",
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: React.ComponentProps<typeof T.Content>) {
  return <T.Content className={cn("pt-4 focus-visible:outline-none", className)} {...props} />;
}

export function Count({ children }: { children: React.ReactNode }) {
  return <span className="rounded-sm bg-neutral-subtle px-1.5 text-2xs font-semibold tabular text-neutral-subtle-foreground">{children}</span>;
}
