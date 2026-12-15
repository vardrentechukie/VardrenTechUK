"use client";
import * as React from "react";
import { CheckCircle2 } from "lucide-react";

const field = "mt-1.5 block min-h-12 w-full rounded-lg border border-border-strong bg-white px-3.5 text-[15px] text-slate-900 placeholder:text-fg-muted focus-visible:border-(--vardren-signal-blue) focus-visible:outline-2 focus-visible:outline-(--vardren-light-blue)";

export function ContactForm() {
  const [state, setState] = React.useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = React.useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("sending");
    setError("");
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const response = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, size: data.size || undefined }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? "We could not send your request. Please try again.");
      setState("sent");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "We could not send your request. Please try again.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="rounded-2xl border border-border-strong bg-white p-8 text-center shadow-sm">
        <CheckCircle2 className="mx-auto size-10 text-(--vardren-signal-blue)" aria-hidden />
        <h2 className="mt-4 font-brand text-2xl font-extrabold text-(--vardren-midnight-navy)">Thank you</h2>
        <p className="mt-2 text-fg-secondary">We have your request and will be in touch to arrange your demo.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-5 rounded-2xl border border-border-strong bg-white p-6 shadow-sm sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm font-semibold text-fg-secondary">Your name<input name="name" required minLength={2} maxLength={120} autoComplete="name" className={field} /></label>
        <label className="text-sm font-semibold text-fg-secondary">Work email<input name="email" type="email" required maxLength={254} autoComplete="email" className={field} /></label>
        <label className="text-sm font-semibold text-fg-secondary">Company<input name="company" required minLength={2} maxLength={160} autoComplete="organization" className={field} /></label>
        <label className="text-sm font-semibold text-fg-secondary">Your role<input name="role" maxLength={120} autoComplete="organization-title" className={field} /></label>
      </div>
      <label className="text-sm font-semibold text-fg-secondary">Number of officers
        <select name="size" defaultValue="" className={field}>
          <option value="">Choose one</option>
          <option value="1-25">1 to 25</option>
          <option value="26-100">26 to 100</option>
          <option value="101-500">101 to 500</option>
          <option value="500+">More than 500</option>
        </select>
      </label>
      <label className="text-sm font-semibold text-fg-secondary">What would you like to improve?
        <textarea name="message" rows={4} maxLength={2000} className={field + " py-3"} />
      </label>
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {error && <p role="alert" className="text-sm font-medium text-(--red-700)">{error}</p>}
      <button type="submit" disabled={state === "sending"} className="inline-flex min-h-12 items-center justify-center rounded-lg bg-(--vardren-signal-blue) px-5 text-[15px] font-semibold text-white hover:bg-(--blue-700) disabled:opacity-60">{state === "sending" ? "Sending…" : "Request a demo"}</button>
      <p className="text-xs leading-relaxed text-fg-muted">We only use these details to respond to your request.</p>
    </form>
  );
}
