"use client";
import * as React from "react";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { demoEmailKey } from "@/components/marketing/demo-email";


export function ContactForm() {
  const [state, setState] = React.useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = React.useState("");
  const emailInput = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    try {
      const email = sessionStorage.getItem(demoEmailKey);
      if (email && emailInput.current && !emailInput.current.value) emailInput.current.value = email;
      sessionStorage.removeItem(demoEmailKey);
    } catch { /* Manual email entry remains available. */ }
  }, []);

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
      <div role="status" tabIndex={-1} ref={(element) => { element?.focus(); }} className="marketing-form marketing-form--success">
        <CheckCircle2 size={40} aria-hidden />
        <h2>Thank you</h2>
        <p>We have your request and will be in touch to arrange your demo.</p>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={submit} className="marketing-form" aria-busy={state === "sending"}>
      <h2>Request a demo</h2>
      <div className="marketing-form-fields">
        <label>Your name<input name="name" required minLength={2} maxLength={120} autoComplete="name" /></label>
        <label>Work email<input ref={emailInput} name="email" type="email" required maxLength={254} autoComplete="email" /></label>
        <label>Company<input name="company" required minLength={2} maxLength={160} autoComplete="organization" /></label>
        <label>Your role (optional)<input name="role" maxLength={120} autoComplete="organization-title" /></label>
      </div>
      <label>Number of officers (optional)
        <select name="size" defaultValue="">
          <option value="">Choose one</option>
          <option value="1-25">1 to 25</option>
          <option value="26-100">26 to 100</option>
          <option value="101-500">101 to 500</option>
          <option value="500+">More than 500</option>
        </select>
      </label>
      <label>What would you like to improve? (optional)
        <textarea name="message" rows={4} maxLength={2000} />
      </label>
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {error && <p role="alert" className="marketing-form-error">{error}</p>}
      <button type="submit" disabled={state === "sending"} className="marketing-button marketing-button--primary">{state === "sending" ? "Sending…" : "Request a demo"}<ArrowUpRight size={17} aria-hidden /></button>
      <p className="marketing-form-note">We only use these details to respond to your request.</p>
    </form>
  );
}
