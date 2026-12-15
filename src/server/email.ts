import "server-only";
import { renderTemplate, type Rendered, type TemplateData, type TemplateId } from "./email-templates";

/**
 * Transactional email through Resend's HTTP API. Optional: with no RESEND_API_KEY and EMAIL_FROM configured,
 * nothing is sent and callers fall back to showing a private link that staff share themselves.
 * Emails never carry record content. They carry a private link that expires and a short explanation.
 */
export const emailConfigured = () => !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;

export function appOrigin(): string | null {
  const raw = process.env.BETTER_AUTH_URL;
  try { return raw ? new URL(raw).origin : null; } catch { return null; }
}

/** Sends a rendered email. Returns false (never throws) when it could not be sent. */
export async function sendEmail(to: string, rendered: Rendered): Promise<boolean> {
  if (!emailConfigured()) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject: rendered.subject, html: rendered.html, text: rendered.text, ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) { console.error("Email delivery failed", response.status); return false; }
    return true;
  } catch (error) { console.error("Email delivery failed", error instanceof Error ? error.message : "Unknown error"); return false; }
}

/** Renders one of the Vardren templates in the company's name and sends it. */
export async function sendTemplate<K extends TemplateId>(to: string | null | undefined, id: K, data: TemplateData<K>, organizationName: string): Promise<boolean> {
  if (!to || !emailConfigured()) return false;
  return sendEmail(to, renderTemplate(id, data, { organizationName, origin: appOrigin() }));
}
