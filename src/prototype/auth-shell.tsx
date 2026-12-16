"use client";
import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, CalendarClock, Check, CheckCircle2, Eye, EyeOff, Info, Lock, MapPin, Route, ShieldCheck, Timer, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { Wordmark, PoweredByVardren } from "@/components/brand/wordmark";
import { Input } from "@/components/ui/input";
import { useDevice } from "@/lib/use-device";
import { useBrand } from "@/lib/brand-store";

/*
 * Visual building blocks for the sign-in and signup screens.
 * They wear the public website's look (src/styles/brand-surfaces.css): a pastel wash with a faint grid, frosted glass cards,
 * dark ink pills and a big heading with one phrase set in a pill. Light and dark follow the app theme.
 * Layout: the brand story beside a glass form card on wide screens; a short brand header above a glass sheet on phones.
 * Everything here is presentation only. The auth flow and its calls live in ./auth.tsx.
 */

export const TAGLINE = ["Your workforce.", "Your operations.", "One platform."] as const;

type Brand = { headline?: string | null; message?: string | null } | undefined;
type Mode = "signin" | "signup";
type ShellProps = { brand: Brand; mode?: Mode; onMode?: (mode: Mode) => void; children: React.ReactNode; footer?: React.ReactNode };

/**
 * Two separate designs, chosen from the device:
 *  - Phone / installed app: the logo and tagline on the wash, and the form on a glass sheet that rises from the bottom, clear of the notch and home bar.
 *  - Desktop and tablet: the brand story on one side and the form on a floating glass card on the other.
 */
export function AuthShell(props: ShellProps) {
  const device = useDevice();
  return device === "phone" ? <PhoneAuthShell {...props} /> : <DesktopAuthShell {...props} />;
}

/** True when the screen is Vardren's own, not an organisation's branded sign-in. */
function useVardrenOnly() {
  const tenant = useBrand();
  return !tenant || (!tenant.appName && !tenant.logos.light && !tenant.logos.dark);
}

/** The tagline with its last line in a pill, as on the website. An organisation's own headline is shown as written. */
function Tagline({ brand, className }: { brand: Brand; className?: string }) {
  return (
    <h2 className={cn("font-brand font-semibold tracking-[-0.035em] text-balance text-(--mk-ink)", className)}>
      {brand?.headline ? brand.headline : <>{TAGLINE[0]} {TAGLINE[1]} <Pill>{TAGLINE[2]}</Pill></>}
    </h2>
  );
}

/** A word or phrase set in a dark rounded pill. In the dark theme the pill turns white. */
export function Pill({ children }: { children: React.ReactNode }) {
  return <span className="whitespace-nowrap rounded-[0.32em] bg-(--mk-ink) px-[0.2em] text-(--mk-canvas) [-webkit-box-decoration-break:clone] [box-decoration-break:clone]">{children}</span>;
}

function PhoneAuthShell({ brand, mode, onMode, children, footer }: ShellProps) {
  const intro = Boolean(mode);
  return (
    <div className="mk-auth mk-wash relative flex h-full flex-col overflow-hidden">
      <div aria-hidden className="mk-grid pointer-events-none absolute inset-0" />
      <header className={cn("relative z-10 flex shrink-0 flex-col items-center gap-3 px-6 pt-[max(1.25rem,calc(env(safe-area-inset-top)+0.75rem))] text-center transition-all duration-300", intro ? "pb-6" : "pb-4")}>
        <Wordmark tenant tone="auto" height={intro ? 30 : 24} priority />
        {intro && <Tagline brand={brand} className="max-w-[20rem] text-[1.65rem] leading-[1.15]" />}
      </header>
      <main className="relative z-10 flex min-h-0 flex-1 flex-col rounded-t-[var(--mk-radius)] border-t border-(--mk-glass-line) bg-(--mk-glass-strong) px-5 pt-2.5 text-fg shadow-[0_-24px_60px_-30px_rgb(25_25_29/0.35)] backdrop-blur-xl animate-[auth-rise_0.35s_ease-out]">
        <span aria-hidden className="mx-auto mb-3 h-1 w-9 shrink-0 rounded-full bg-(--mk-line)" />
        {mode && onMode && <div className="mb-3 shrink-0"><ModeSwitch mode={mode} onMode={onMode} block /></div>}
        <div className="mx-auto flex min-h-0 w-full max-w-[26rem] flex-1 flex-col justify-center gap-4 overflow-y-auto overscroll-contain pb-3 [scrollbar-width:none]">{children}</div>
        <footer className="mx-auto grid w-full max-w-[26rem] shrink-0 gap-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1 text-center text-2xs text-(--mk-subtle)">
          {footer}
          <p className="flex items-center justify-center gap-1.5"><Lock className="size-3" aria-hidden /> Every sign-in is recorded <PoweredByVardren className="ml-1" /></p>
        </footer>
      </main>
    </div>
  );
}

function DesktopAuthShell({ brand, mode, onMode, children, footer }: ShellProps) {
  const vardrenOnly = useVardrenOnly();
  return (
    <div className="mk-auth mk-wash relative h-full overflow-y-auto">
      <div aria-hidden className="mk-grid pointer-events-none absolute inset-0 min-h-full" />
      <div className="relative mx-auto flex min-h-full w-full max-w-7xl flex-col px-6 sm:px-8">
        <header className="mt-5 flex items-center justify-between rounded-full mk-glass py-3 pl-6 pr-3">
          {vardrenOnly ? <Link href="/" aria-label="Vardren home" className="inline-flex rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--mk-signal)"><Wordmark tone="auto" height={26} priority /></Link> : <Wordmark tenant tone="auto" height={26} priority />}
          {vardrenOnly && <Link href="/" className="group inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-(--mk-ink-soft) transition-colors hover:bg-(--mk-glass) hover:text-(--mk-ink)"><ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden /> Back to website</Link>}
        </header>
        <div className="grid flex-1 items-center gap-12 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] xl:gap-20 xl:py-10">
          <BrandStory brand={brand} />
          <main className="mx-auto flex w-full max-w-[30rem] min-w-0 flex-col">
            <div className="mk-glass flex w-full flex-col gap-6 rounded-[var(--mk-radius)] p-8 xl:p-10">
              {mode && onMode && <div className="flex justify-center"><ModeSwitch mode={mode} onMode={onMode} /></div>}
              <div className="flex w-full flex-col gap-6">{children}</div>
            </div>
            <footer className="mt-5 grid w-full gap-2 text-center text-xs text-(--mk-subtle)">
              {footer}
              <p className="flex items-center justify-center gap-1.5"><Lock className="size-3" aria-hidden /> Secure access for authorised personnel. Every sign-in is recorded.</p>
            </footer>
          </main>
        </div>
      </div>
    </div>
  );
}

function ModeSwitch({ mode, onMode, block }: { mode: Mode; onMode: (mode: Mode) => void; block?: boolean }) {
  return (
    <div role="group" aria-label="Choose" className={cn("inline-grid grid-cols-2 rounded-full bg-(--mk-glass) p-1 text-sm ring-1 ring-(--mk-line)", block && "grid w-full")}>
      {(["signin", "signup"] as const).map((item) => (
        <button key={item} type="button" aria-pressed={mode === item} onClick={() => onMode(item)}
          className={cn("min-h-10 rounded-full px-5 font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mk-signal)", mode === item ? "bg-(--mk-ink) text-(--mk-canvas) shadow-[0_10px_24px_-12px_rgb(25_25_29/0.6)]" : "text-(--mk-muted) hover:text-(--mk-ink)")}>
          {item === "signin" ? "Sign in" : "Create organisation"}
        </button>
      ))}
    </div>
  );
}

/** Wide screens: the brand story, a glimpse of the product, and how access is protected. */
function BrandStory({ brand }: { brand: Brand }) {
  return (
    <aside className="hidden min-w-0 lg:grid lg:gap-8" aria-label="About Vardren">
      <div className="grid gap-6">
        <p className="mk-glass inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium text-(--mk-ink-soft)">
          <span aria-hidden className="size-1.5 rounded-full bg-(--mk-signal)" />
          Security workforce and operations software · UK and Ireland
        </p>
        <Tagline brand={brand} className="text-5xl leading-[1.08] xl:text-[3.6rem]" />
        <p className="max-w-lg text-lg leading-relaxed text-pretty text-(--mk-muted)">{brand?.message || "Rostering, HR, compliance, frontline operations and command and control for security teams across the UK and Ireland."}</p>
      </div>
      <OpsPreview />
      <ul className="grid gap-2.5 text-sm text-(--mk-muted)">
        <li className="flex items-center gap-2.5"><ShieldCheck className="size-4 text-(--mk-signal)" aria-hidden /> Two-factor sign-in and step-up checks for sensitive records</li>
        <li className="flex items-center gap-2.5"><MapPin className="size-4 text-(--mk-signal)" aria-hidden /> Data held in London</li>
        <li className="flex items-center gap-2.5"><Lock className="size-4 text-(--mk-signal)" aria-hidden /> Every sign-in and record view is audited</li>
      </ul>
      <PoweredByVardren className="text-(--mk-subtle)" />
    </aside>
  );
}

/** Decorative: three product moments on glass, staggered in. Hidden from assistive technology because it is illustration, not data. */
function OpsPreview() {
  const cards = [
    { Icon: CalendarClock, title: "Tonight's roster", meta: "Officers on duty · gaps flagged", wash: "bg-(--mk-lavender)" },
    { Icon: Route, title: "Patrol · Loading bay route", meta: "6 of 8 checkpoints scanned", wash: "bg-(--mk-sky)", progress: 75 },
    { Icon: Timer, title: "Lone worker check-in", meta: "Checked in safe · 02:14", wash: "bg-(--mk-mint)", done: true },
  ];
  return (
    <div aria-hidden className="grid max-w-md gap-2.5">
      {cards.map(({ Icon, title, meta, wash, progress, done }, index) => (
        <div key={title} style={{ animationDelay: `${120 + index * 110}ms` }} className={cn("auth-rise mk-glass flex items-center gap-3 rounded-[22px] p-3.5", index === 1 && "ml-6", index === 2 && "ml-12")}>
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-full text-(--mk-ink)", wash)}><Icon className="size-[18px]" /></span>
          <span className="grid min-w-0 flex-1 gap-1">
            <span className="truncate text-sm font-medium text-(--mk-ink)">{title}</span>
            <span className="truncate text-xs text-(--mk-muted)">{meta}</span>
            {progress !== undefined && <span className="h-1 overflow-hidden rounded-full bg-(--mk-line)"><span className="block h-full rounded-full bg-(--mk-ink)" style={{ width: `${progress}%` }} /></span>}
          </span>
          {done ? <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-300" /> : index === 0 ? <Users className="size-4 text-(--mk-subtle)" /> : null}
        </div>
      ))}
    </div>
  );
}

/** Numbered step rail. Completed steps show a tick; the current one is announced. */
export function StepRail({ labels, current }: { labels: string[]; current: number }) {
  const phone = useDevice() === "phone";
  const caption = <p className={cn("font-medium uppercase tracking-[0.08em] text-(--mk-subtle)", phone ? "text-2xs" : "text-xs")} aria-live="polite">Step {current + 1} of {labels.length} <span aria-hidden>·</span> <span className="text-(--mk-ink)">{labels[current]}</span></p>;
  if (phone) return (
    <nav aria-label="Progress" className="grid gap-1.5">
      <ol className="flex gap-1.5">{labels.map((label, index) => <li key={label} aria-current={index === current ? "step" : undefined} className={cn("h-1 flex-1 rounded-full transition-colors duration-300", index <= current ? "bg-(--mk-ink)" : "bg-(--mk-line)")}><span className="sr-only">{label}{index < current ? " (complete)" : ""}</span></li>)}</ol>
      {caption}
    </nav>
  );
  return (
    <nav aria-label="Progress" className="grid gap-3">
      <ol className="flex items-center gap-1.5">
        {labels.map((label, index) => {
          const state = index < current ? "done" : index === current ? "current" : "todo";
          return (
            <li key={label} aria-current={state === "current" ? "step" : undefined} className="flex flex-1 items-center gap-1.5 last:flex-none">
              <span title={label} className={cn("grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold transition-colors duration-200",
                state === "done" && "bg-(--mk-ink) text-(--mk-canvas)", state === "current" && "bg-(--mk-glass-strong) text-(--mk-ink) ring-2 ring-(--mk-ink)", state === "todo" && "text-(--mk-subtle) ring-1 ring-(--mk-line)")}>
                {state === "done" ? <Check className="size-3.5" aria-hidden /> : index + 1}
                <span className="sr-only">{label}{state === "done" ? " (complete)" : ""}</span>
              </span>
              {index < labels.length - 1 && <span aria-hidden className={cn("h-0.5 flex-1 rounded-full transition-colors duration-300", index < current ? "bg-(--mk-ink)" : "bg-(--mk-line)")} />}
            </li>
          );
        })}
      </ol>
      {caption}
    </nav>
  );
}

/** One screen of the flow. Re-keyed per step so it animates in, and moves focus to its heading for screen readers. */
export function StepPanel({ children, onSubmit, className }: { children: React.ReactNode; onSubmit?: (event: React.FormEvent) => void; className?: string }) {
  const Tag = onSubmit ? "form" : "div";
  const phone = useDevice() === "phone";
  return <Tag onSubmit={onSubmit} noValidate={onSubmit ? true : undefined} className={cn("auth-step grid min-w-0", phone ? "gap-4" : "gap-5", className)}>{children}</Tag>;
}

export function Head({ Icon, title, body, eyebrow, highlight }: { Icon: React.ElementType; title: string; body?: React.ReactNode; eyebrow?: string; /** A word or phrase of the title to set in a pill. */ highlight?: string }) {
  const ref = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => {
    // Move focus to the new heading after a step change, unless the step already focused one of its fields.
    const active = document.activeElement;
    if (!active || active === document.body || !ref.current?.closest(".auth-step")?.contains(active)) ref.current?.focus({ preventScroll: true });
  }, [title]);
  const phone = useDevice() === "phone";
  const at = highlight ? title.lastIndexOf(highlight) : -1;
  return (
    <div className="grid gap-3.5">
      {!phone && <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-full bg-(--mk-ink) text-(--mk-canvas) shadow-[0_10px_24px_-12px_rgb(25_25_29/0.6)]"><Icon className="size-5" aria-hidden /></span>
        {eyebrow && <p className="inline-flex items-center gap-2 rounded-full bg-(--mk-glass) px-3 py-1 text-xs font-medium text-(--mk-ink-soft) ring-1 ring-(--mk-line)"><span aria-hidden className="size-1.5 rounded-full bg-(--mk-signal)" />{eyebrow}</p>}
      </div>}
      <div className="grid gap-2">
        <h1 ref={ref} tabIndex={-1} className={cn("font-brand font-semibold leading-[1.12] tracking-[-0.035em] text-(--mk-ink) outline-none", phone ? "text-[1.6rem]" : "text-[2rem]")}>
          {at >= 0 ? <>{title.slice(0, at)}<Pill>{highlight}</Pill>{title.slice(at + highlight!.length)}</> : title}
        </h1>
        {body && <p className={cn("text-(--mk-muted)", phone ? "text-sm leading-snug" : "text-[15px] leading-relaxed")}>{body}</p>}
      </div>
    </div>
  );
}

export function Back({ onClick, label = "Back" }: { onClick: () => void; label?: string }) {
  return <button type="button" onClick={onClick} className="-ml-2 inline-flex min-h-9 w-fit items-center gap-1.5 rounded-full px-2 text-sm font-medium text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg"><ArrowLeft className="size-4" aria-hidden /> {label}</button>;
}

/** Inline banner for errors, information and success. Errors are announced immediately. */
export function Notice({ tone = "critical", title, children }: { tone?: "critical" | "info" | "success" | "warning"; title?: string; children: React.ReactNode }) {
  const Icon = tone === "success" ? CheckCircle2 : tone === "info" ? Info : AlertTriangle;
  return (
    <div role={tone === "critical" ? "alert" : "status"} className={cn("flex gap-3 rounded-2xl border p-3.5 text-sm",
      tone === "critical" && "border-critical/30 bg-critical-subtle text-critical-text", tone === "success" && "border-success/30 bg-success-subtle text-success-text",
      tone === "info" && "border-border bg-surface-sunken text-fg-secondary", tone === "warning" && "border-warning/30 bg-warning-subtle text-warning-text")}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="grid gap-0.5">{title && <p className="font-semibold">{title}</p>}<div>{children}</div></div>
    </div>
  );
}

export function PasswordInput({ id, value, onChange, autoComplete, shown, onToggle, invalid, autoFocus }: { id: string; value: string; onChange: (value: string) => void; autoComplete: string; shown: boolean; onToggle: () => void; invalid?: boolean; autoFocus?: boolean }) {
  return (
    <div className="relative">
      <Input id={id} type={shown ? "text" : "password"} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} autoFocus={autoFocus} autoCapitalize="none" spellCheck={false} className="h-12 pr-12 text-base" aria-invalid={invalid} />
      <button type="button" onClick={onToggle} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-2xl text-fg-muted hover:text-fg" aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown}>{shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
    </div>
  );
}

/** Shown while an existing session is being restored, so the form does not flash before the workspace opens. */
export function CheckingSession() {
  return (
    <div className="grid gap-5" role="status" aria-live="polite">
      <span className="sr-only">Checking for an existing session…</span>
      <div aria-hidden className="grid gap-3">
        <span className="size-11 animate-pulse rounded-full bg-surface-sunken" />
        <span className="h-8 w-2/3 animate-pulse rounded-lg bg-surface-sunken" />
        <span className="h-4 w-full animate-pulse rounded bg-surface-sunken" />
      </div>
      <span aria-hidden className="h-12 w-full animate-pulse rounded-2xl bg-surface-sunken" />
      <span aria-hidden className="h-12 w-full animate-pulse rounded-2xl bg-surface-sunken" />
    </div>
  );
}
