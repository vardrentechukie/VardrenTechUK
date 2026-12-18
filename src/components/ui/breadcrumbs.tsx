import * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type Crumb = { label: string; href?: string };

/** Location trail for page headers. The last crumb is the current page and is not a link. Collapses to the last two on narrow screens. */
export function Breadcrumbs({ items, className }: { items: readonly Crumb[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("min-w-0 text-sm", className)}>
      <ol className="flex min-w-0 items-center gap-1 text-fg-muted">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          const hiddenOnMobile = index < items.length - 2;
          return (
            <li key={`${item.label}-${index}`} className={cn("flex min-w-0 items-center gap-1", hiddenOnMobile && "hidden sm:flex")}>
              {index > 0 && <ChevronRight className="size-3.5 shrink-0" aria-hidden />}
              {last || !item.href
                ? <span aria-current={last ? "page" : undefined} className={cn("truncate", last && "font-medium text-fg")}>{item.label}</span>
                : <Link href={item.href} className="truncate rounded-sm hover:text-fg hover:underline focus-visible:outline-2 focus-visible:outline-focus">{item.label}</Link>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
