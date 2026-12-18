"use client";
import * as React from "react";
import { Clock, Send, ShieldCheck, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { ErrorState, EmptyState } from "@/components/patterns/states";
import type { Presented } from "@/domain/chat";

type View = { organisation: string; client: string; expires: string | null; messages: Presented[] };
type Waiting = { id: string; body: string; failed: boolean; error?: string };
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" });

/** What a client sees: a private conversation with the security team. Staff names and internal messages never reach this page. */
export function ClientPage() {
  const token = React.useRef("");
  const [view, setView] = React.useState<View>();
  const [error, setError] = React.useState("");
  const [text, setText] = React.useState("");
  const [website, setWebsite] = React.useState("");
  const [waiting, setWaiting] = React.useState<Waiting[]>([]);
  const end = React.useRef<HTMLDivElement>(null);

  const call = React.useCallback(async (payload: Record<string, unknown>) => {
    const response = await fetch("/api/client-chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: token.current, ...payload }) });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? "This page could not be loaded.");
    return body as View;
  }, []);
  const load = React.useCallback(async () => {
    try { setView(await call({ action: "view" })); setError(""); } catch (cause) { setError(cause instanceof Error ? cause.message : "This page could not be loaded."); }
  }, [call]);
  React.useEffect(() => {
    token.current = window.location.hash.slice(1);
    queueMicrotask(() => void load());
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 10_000);
    return () => window.clearInterval(timer);
  }, [load]);
  React.useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [view?.messages.length, waiting.length]);

  const deliver = React.useCallback(async (item: Waiting) => {
    try {
      const next = await call({ action: "send", clientMsgId: item.id, body: item.body, website });
      setView(next); setWaiting((list) => list.filter((entry) => entry.id !== item.id));
    } catch (cause) { setWaiting((list) => list.map((entry) => entry.id === item.id ? { ...entry, failed: true, error: cause instanceof Error ? cause.message : "Not sent." } : entry)); }
  }, [call, website]);
  const send = () => {
    const body = text.trim();
    if (!body) return;
    const item: Waiting = { id: crypto.randomUUID(), body, failed: false };
    setWaiting((list) => [...list, item]); setText(""); void deliver(item);
  };
  const retry = (item: Waiting) => { setWaiting((list) => list.map((entry) => entry.id === item.id ? { ...entry, failed: false, error: undefined } : entry)); void deliver(item); };

  if (!view) return <main className="mx-auto grid min-h-dvh max-w-2xl place-items-center px-6">{error ? <ErrorState title="Page unavailable" body={error} /> : <EmptyState title="Loading messages…" />}</main>;
  return (
    <main className="mx-auto flex h-dvh max-w-2xl flex-col px-4 py-4">
      <header className="grid gap-1 pb-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-primary"><ShieldCheck className="size-4" aria-hidden />{view.organisation}</p>
        <h1 className="text-xl font-semibold tracking-tight">{view.client}</h1>
        <p className="text-sm text-fg-muted">Messages with your security team. This page refreshes automatically.</p>
      </header>
      <section aria-label="Messages" role="log" aria-live="polite" className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border bg-canvas p-3">
        {view.messages.length === 0 && waiting.length === 0 && <p className="py-12 text-center text-sm text-fg-muted">No messages yet. Write to your security team below.</p>}
        <ul className="grid gap-2">
          {view.messages.map((message) => (
            <li key={message.id} className={cn("flex", message.mine ? "justify-end" : "justify-start")}>
              <article className={cn("max-w-[85%] rounded-2xl px-3 py-2 text-sm", message.mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border border-border bg-surface")}>
                <p className={cn("mb-0.5 text-xs font-semibold", message.mine ? "text-primary-foreground/80" : "text-fg-secondary")}>{message.mine ? "You" : message.from.name}</p>
                {message.withdrawn ? <p className="italic opacity-70">This message was withdrawn.</p> : <p className="whitespace-pre-wrap break-words">{message.body}</p>}
                <time dateTime={message.at} className={cn("mt-1 block text-right text-xs", message.mine ? "text-primary-foreground/80" : "text-fg-muted")}>{when(message.at)}</time>
              </article>
            </li>
          ))}
          {waiting.map((item) => (
            <li key={item.id} className="flex justify-end">
              <article className={cn("max-w-[85%] rounded-2xl rounded-br-sm px-3 py-2 text-sm", item.failed ? "border border-critical/40 bg-critical-subtle" : "bg-primary/70 text-primary-foreground")}>
                <p className="whitespace-pre-wrap break-words">{item.body}</p>
                <p className="mt-1 flex items-center justify-end gap-1.5 text-xs">{item.failed ? <><TriangleAlert size={12} aria-hidden />{item.error}<button className="font-semibold underline" onClick={() => retry(item)}>Retry</button></> : <><Clock size={12} aria-hidden />Sending…</>}</p>
              </article>
            </li>
          ))}
        </ul>
        <div ref={end} />
      </section>
      <footer className="grid gap-2 pt-3">
        <input value={website} onChange={(event) => setWebsite(event.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
        <div className="flex items-end gap-2">
          <Textarea value={text} onChange={(event) => setText(event.target.value)} rows={2} maxLength={2000} aria-label="Message to your security team" placeholder="Write to your security team" className="min-h-12 flex-1 resize-none" />
          <Button size="icon-lg" aria-label="Send" disabled={!text.trim()} onClick={send}><Send /></Button>
        </div>
        <p className="text-xs text-fg-muted">In an emergency, call 999. This page is not monitored as an alarm.{view.expires ? ` This link expires ${when(view.expires)}.` : ""} Keep it private: anyone with it can read this conversation.</p>
      </footer>
      <p className="pt-2 text-center text-2xs text-fg-muted">Vardren</p>
    </main>
  );
}
