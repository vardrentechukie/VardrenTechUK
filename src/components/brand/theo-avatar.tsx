import { cn } from "@/lib/utils";

/**
 * Theo's portrait, supplied by Vardren. The transparent cut-out sits on a soft tint so it reads in light and dark.
 * Pass alt="" where the text "Theo" is already announced next to it (a labelled button, a name beside it).
 */
export function TheoAvatar({ size = 28, alt = "Theo", className }: { size?: number; alt?: string; className?: string }) {
  const src = size > 40 ? "/theo/theo-192.webp" : "/theo/theo-64.webp";
  return (
    <span style={{ width: size, height: size }} className={cn("inline-block shrink-0 overflow-hidden rounded-full bg-primary-subtle", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a small fixed asset served from /public */}
      <img src={src} alt={alt} width={size} height={size} decoding="async" draggable={false} className="size-full object-cover object-top" />
    </span>
  );
}
