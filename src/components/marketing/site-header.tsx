"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { Menu } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { ButtonLink, Container } from "./ui";

const navigation = [
  { href: "/platform", label: "Platform" },
  { href: "/security", label: "Security" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader({ signInHref }: { signInHref: string }) {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const closeMenu = (destination: string) => {
    if (!menu.current?.open) return;
    menu.current.open = false;
    if (destination === pathname) menu.current.querySelector("summary")?.focus();
  };
  const links = () => navigation.map(({ href, label }) => (
    <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} onClick={() => closeMenu(href)}>{label}</Link>
  ));
  return <header className="marketing-header">
    <Container className="marketing-header-inner">
      <Link href="/" aria-label="Vardren home" onClick={() => closeMenu("/")}><Wordmark height={34} priority /></Link>
      <nav aria-label="Main" className="marketing-nav">{links()}</nav>
      <div className="marketing-header-actions">
        <a href={signInHref}>Sign in</a>
        <ButtonLink href="/contact">Book a demo</ButtonLink>
      </div>
      <details className="marketing-mobile-menu" ref={menu} onKeyDown={(event) => {
        if (event.key === "Escape" && menu.current?.open) {
          closeMenu(pathname);
        }
      }}>
        <summary aria-label="Menu"><Menu size={23} aria-hidden /></summary>
        <nav aria-label="Mobile">
          {links()}
          <a href={signInHref}>Sign in</a>
          <ButtonLink href="/contact" onClick={() => closeMenu("/contact")}>Book a demo</ButtonLink>
        </nav>
      </details>
    </Container>
  </header>;
}
