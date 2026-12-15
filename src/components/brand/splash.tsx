"use client";
import * as React from "react";
import { Wordmark } from "./wordmark";
import { useBrand } from "@/lib/brand-store";

/**
 * Full-screen loading screen shown while the workspace opens: a glowing brand mark inside a turning ring, drifting light behind it
 * and a slim progress bar. It uses the organisation's own logo when it has one. Respects reduced motion.
 */
export function Splash({ message = "Opening your workspace" }: { message?: string }) {
  const brand = useBrand();
  const name = brand?.appName;
  return (
    <div role="status" aria-live="polite" aria-label={message} className="relative grid h-full min-h-dvh place-items-center overflow-hidden bg-deep-navy px-6 text-white">
      <div aria-hidden className="absolute -left-24 top-[-6rem] size-[26rem] animate-[splash-float_7s_ease-in-out_infinite] rounded-full bg-[#635BDF]/45 blur-3xl" />
      <div aria-hidden className="absolute -right-20 bottom-[-5rem] size-[24rem] animate-[splash-float_9s_ease-in-out_infinite_reverse] rounded-full bg-[#3b36a8]/50 blur-3xl" />
      <div className="relative grid justify-items-center gap-8">
        <div className="relative grid size-40 place-items-center">
          <span aria-hidden className="absolute inset-0 animate-[splash-ring_1.6s_linear_infinite] rounded-full border-2 border-white/10 border-t-[#8f89ff]" />
          <span aria-hidden className="absolute inset-3 rounded-full bg-white/5 backdrop-blur-sm" />
          <div className="relative animate-[splash-pulse_2.4s_ease-in-out_infinite]"><Wordmark tenant tone="reverse" height={26} priority /></div>
        </div>
        <div className="grid justify-items-center gap-3 text-center">
          <p className="text-base font-medium">{message}</p>
          {name && <p className="-mt-2 text-xs text-white/60">{name}</p>}
          <div aria-hidden className="h-1 w-40 overflow-hidden rounded-full bg-white/10"><div className="h-full w-2/5 animate-[splash-bar_1.2s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-[#635BDF] to-[#a8a3ff]" /></div>
        </div>
      </div>
    </div>
  );
}
