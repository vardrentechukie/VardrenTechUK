import * as React from "react";
import { cn } from "@/lib/utils";
import { brand } from "@/config/brand";

/** The Vardren application icon. The same for every organisation. */
export function AppMark({ size, className }: { size: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={brand.assets.icon512} alt={brand.name} width={size} height={size} className={cn("rounded-[22%] shadow-[0_8px_30px_-6px_rgb(99_91_223/0.85)]", className)} style={{ width: size, height: size }} />;
}
