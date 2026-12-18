import type { ReactNode } from "react";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { ForceTheme } from "@/components/providers/theme-provider";
import "./marketing.css";

/** The public website is always light, whatever theme the signed-in app uses. */
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="light" className="mk min-h-screen overflow-x-clip">
      <ForceTheme theme="light" />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-(--mk-ink) focus:px-5 focus:py-3 focus:text-white">Skip to content</a>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
    </div>
  );
}
