import type { ReactNode } from "react";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { signInHref } from "@/components/marketing/ui";
import "./marketing.css";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="light" className="marketing-site">
      <a href="#marketing-main" className="marketing-skip">Skip to content</a>
      <SiteHeader signInHref={signInHref} />
      <main id="marketing-main" tabIndex={-1}>{children}</main>
      <SiteFooter />
    </div>
  );
}
