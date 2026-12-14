import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export const signInHref = process.env.VARDREN_FRONTEND_URL
  ? new URL("/app", process.env.VARDREN_FRONTEND_URL).href
  : "/app";

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-5 sm:px-8", className)}>{children}</div>;
}

export function Eyebrow({ children, tone = "light" }: { children: ReactNode; tone?: "light" | "dark" }) {
  return <p className={cn("text-xs font-semibold uppercase tracking-[0.16em]", tone === "dark" ? "text-(--vardren-light-blue)" : "text-(--vardren-signal-blue)")}>{children}</p>;
}

export function Heading({ children, tone = "light", as: Tag = "h2", className }: { children: ReactNode; tone?: "light" | "dark"; as?: "h1" | "h2" | "h3"; className?: string }) {
  return <Tag className={cn("font-brand font-extrabold tracking-tight text-balance", Tag === "h1" ? "text-4xl sm:text-5xl lg:text-6xl" : "text-3xl sm:text-4xl", tone === "dark" ? "text-white" : "text-(--vardren-midnight-navy)", className)}>{children}</Tag>;
}

export function Lead({ children, tone = "light", className }: { children: ReactNode; tone?: "light" | "dark"; className?: string }) {
  return <p className={cn("text-lg leading-relaxed text-pretty", tone === "dark" ? "text-slate-300" : "text-slate-600", className)}>{children}</p>;
}

const button = {
  base: "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 text-[15px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--vardren-light-blue)",
  primary: "bg-(--vardren-signal-blue) text-white hover:bg-(--blue-700)",
  secondaryLight: "border border-slate-300 bg-white text-(--vardren-midnight-navy) hover:border-(--vardren-signal-blue) hover:text-(--vardren-signal-blue)",
  secondaryDark: "border border-white/25 text-white hover:bg-white/10",
};

export function ButtonLink({ href, children, variant = "primary", arrow, className }: { href: string; children: ReactNode; variant?: "primary" | "secondaryLight" | "secondaryDark"; arrow?: boolean; className?: string }) {
  return (
    <Link href={href} className={cn(button.base, button[variant], className)}>
      {children}{arrow && <ArrowRight className="size-4" aria-hidden />}
    </Link>
  );
}

export function Section({ children, className, id, tone = "white" }: { children: ReactNode; className?: string; id?: string; tone?: "white" | "grey" | "navy" }) {
  return (
    <section id={id} className={cn("py-20 sm:py-24", tone === "white" && "bg-white", tone === "grey" && "bg-(--vardren-cloud-grey)", tone === "navy" && "bg-(--vardren-midnight-navy)", className)}>
      <Container>{children}</Container>
    </section>
  );
}
