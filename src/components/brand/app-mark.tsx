"use client";
import * as React from "react";
import { cn } from "@/lib/utils";
import { useBrand } from "@/lib/brand-store";
import { Wordmark } from "./wordmark";

/** The Vardren app icon, or the organisation's own logo when it has one. */
export function AppMark({ size, className, onlyVardren }: { size: number; className?: string; onlyVardren?: boolean }) {
  const tenant = useBrand();
  // Vardren's own organisation carries the Vardren wordmark as its logo; that should never replace the app icon. Other companies show their own logo.
  const branded = Boolean(tenant && (tenant.logos.light || tenant.logos.dark) && !/^vardren/i.test(tenant.appName?.trim() ?? ""));
  if (onlyVardren && branded) return null;
  if (branded) return <div className={cn("grid place-items-center rounded-2xl bg-white/10 px-2 ring-1 ring-white/20 backdrop-blur", className)} style={{ height: size, minWidth: size }}><Wordmark tenant tone="reverse" height={Math.round(size * 0.28)} /></div>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/icons/icon-512.png" alt="Vardren" width={size} height={size} className={cn("rounded-[22%] shadow-[0_8px_30px_-6px_rgb(99_91_223/0.85)]", className)} style={{ width: size, height: size }} />;
}
