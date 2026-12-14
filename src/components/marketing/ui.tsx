import Link from "next/link";
import type { MouseEventHandler, ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export const signInHref = process.env.VARDREN_FRONTEND_URL
  ? new URL("/app", process.env.VARDREN_FRONTEND_URL).href
  : "/app";

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("marketing-container", className)}>{children}</div>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="marketing-kicker">{children}</p>;
}

export function ButtonLink({ href, children, onClick }: {
  href: string; children: ReactNode; onClick?: MouseEventHandler<HTMLAnchorElement>;
}) {
  return <Link href={href} onClick={onClick} className="marketing-button marketing-button--primary">
    {children}<ArrowUpRight size={17} aria-hidden />
  </Link>;
}

export function PageIntro({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return <section className="marketing-intro">
    <Container className="marketing-intro-grid">
      <div><Eyebrow>{label}</Eyebrow><h1>{title}</h1></div>
      <div className="marketing-intro-copy">{children}</div>
    </Container>
  </section>;
}

export function DemoBanner({ title, children }: { title: string; children: ReactNode }) {
  return <section className="marketing-demo">
    <Container className="marketing-demo-inner">
      <div><h2>{title}</h2><p>{children}</p></div>
      <ButtonLink href="/contact">Book a demo</ButtonLink>
    </Container>
  </section>;
}
