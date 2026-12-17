"use client";
import * as React from "react";
import { ArrowUp, Lock, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { suite } from "./client";

type Status = { enabled: false; reason: string };
const orb = "bg-[radial-gradient(circle_at_30%_25%,#ffffff_0,#e7e4fb_28%,#a5a0f0_66%,#635BDF_100%)]";

/**
 * Theo, the floating assistant. Only drawn for people whose server-side session holds the Theo capability
 * (administrators, schedulers and payroll officers); the Theo endpoint checks the same capability itself.
 * There is no AI backend yet, so the panel reports that honestly instead of simulating a conversation.
 */
export function TheoBubble({ context }: { context: string }) {
  const [open, setOpen] = React.useState(false);
  const [state, setState] = React.useState<{ status?: Status; error?: string; loading: boolean }>({ loading: false });
  const fab = React.useRef<HTMLButtonElement>(null);
  const close = React.useRef<HTMLButtonElement>(null);
  const requested = React.useRef(false);
  const isOpen = React.useRef(false);
  React.useEffect(() => { isOpen.current = open; }, [open]);

  const toggle = React.useCallback((next?: boolean) => setOpen((value) => next ?? !value), []);

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j") { event.preventDefault(); toggle(); }
      else if (event.key === "Escape" && isOpen.current) { setOpen(false); fab.current?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  React.useEffect(() => {
    if (!open) return;
    close.current?.focus();
    if (requested.current) return;
    requested.current = true;
    setState({ loading: true });
    suite<Status>("theo.status").then((status) => setState({ status, loading: false })).catch((error: Error) => { requested.current = false; setState({ error: error.message, loading: false }); });
  }, [open]);

  return (
    <>
      {open && (
        <section id="theo-panel" role="dialog" aria-label="Theo" className="fixed bottom-40 right-4 z-40 flex h-[min(34rem,calc(100dvh-11rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-surface-raised shadow-overlay md:bottom-24">
          <header className="flex items-center gap-2.5 border-b border-border px-4 py-3">
            <span aria-hidden className={cn("size-7 shrink-0 rounded-full", orb)} />
            <div className="min-w-0 flex-1"><div className="text-sm font-semibold leading-tight">Theo</div><div className="text-xs text-fg-muted">Uses your own permissions</div></div>
            <button ref={close} type="button" onClick={() => { setOpen(false); fab.current?.focus(); }} aria-label="Close Theo" className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-surface-hover hover:text-fg"><X className="size-4" /></button>
          </header>
          <p className="mx-4 mt-3 rounded-lg bg-surface-sunken px-3 py-1.5 text-xs text-fg-secondary">Looking at: {context}</p>
          <div className="flex-1 overflow-y-auto px-4 py-4 text-sm" aria-live="polite">
            {state.loading ? <p className="text-fg-muted">Checking Theo…</p> : state.error ? <p role="alert" className="rounded-xl border border-border bg-surface p-3 text-critical-text">{state.error}</p> : state.status ? (
              <div className="grid gap-3 rounded-xl border border-border bg-surface p-4">
                <div className="flex items-center gap-2 font-medium"><Lock className="size-4 text-fg-muted" aria-hidden />Theo is not switched on yet</div>
                <p className="text-fg-secondary">{state.status.reason}</p>
                <p className="text-fg-secondary">Everything else in Vardren works as normal. When Theo is enabled it will see only what your own permissions allow, show where its answers came from, and ask you to approve any change before it is made.</p>
              </div>
            ) : null}
          </div>
          <form onSubmit={(event) => event.preventDefault()} className="border-t border-border p-3">
            <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-1.5 opacity-70">
              <input disabled aria-label="Message Theo" placeholder="Theo is not available yet" className="h-8 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-fg-muted" />
              <button type="submit" disabled aria-label="Send" className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"><ArrowUp className="size-4" /></button>
            </div>
          </form>
        </section>
      )}
      <button ref={fab} type="button" onClick={() => toggle()} aria-label={open ? "Close Theo" : "Open Theo"} aria-expanded={open} aria-controls={open ? "theo-panel" : undefined} title="Theo (Ctrl or Cmd + J)"
        className={cn("fixed bottom-24 right-4 z-40 grid size-14 place-items-center rounded-full shadow-[0_12px_28px_-8px_rgba(99,91,223,0.7)] ring-1 ring-white/60 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:bottom-6", orb)}>
        <span aria-hidden className="text-lg font-bold text-[#2b2570]">T</span>
      </button>
    </>
  );
}
