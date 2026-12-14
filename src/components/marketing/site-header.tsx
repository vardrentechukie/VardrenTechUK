import Link from "next/link";
import { Menu } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { ButtonLink, Container, signInHref } from "./ui";

export const navLinks = [
  { href: "/platform", label: "Platform" },
  { href: "/security", label: "Security" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <Container className="flex h-16 items-center justify-between gap-6">
        <Link href="/" aria-label="Vardren home" className="shrink-0"><Wordmark tone="default" height={26} priority /></Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => (
            <Link key={link.href} href={link.href} className="rounded-md px-3 py-2 text-[15px] font-medium text-slate-700 hover:bg-slate-100 hover:text-(--vardren-midnight-navy)">{link.label}</Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <a href={signInHref} className="rounded-md px-3 py-2 text-[15px] font-medium text-slate-700 hover:bg-slate-100">Sign in</a>
          <ButtonLink href="/contact" className="min-h-10 px-4">Request a demo</ButtonLink>
        </div>
        <details className="group relative md:hidden">
          <summary className="flex size-11 cursor-pointer list-none items-center justify-center rounded-md border border-slate-200 text-(--vardren-midnight-navy) [&::-webkit-details-marker]:hidden" aria-label="Menu"><Menu className="size-5" aria-hidden /></summary>
          <div className="absolute right-0 top-14 grid w-64 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
            {navLinks.map((link) => <Link key={link.href} href={link.href} className="rounded-md px-3 py-3 text-[15px] font-medium text-slate-800 hover:bg-slate-100">{link.label}</Link>)}
            <a href={signInHref} className="rounded-md px-3 py-3 text-[15px] font-medium text-slate-800 hover:bg-slate-100">Sign in</a>
            <ButtonLink href="/contact" className="mt-1">Request a demo</ButtonLink>
          </div>
        </details>
      </Container>
    </header>
  );
}
