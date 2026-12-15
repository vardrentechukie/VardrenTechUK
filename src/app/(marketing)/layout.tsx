import type { ReactNode } from "react";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";

/** The public website is always light, whatever theme the signed-in app uses. */
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="light" className="bg-white text-fg-secondary">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-(--vardren-midnight-navy)">Skip to content</a>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
    </div>
  );
}
