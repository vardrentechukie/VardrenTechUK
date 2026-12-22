/**
 * Where to send someone after sign-in. Only a path on this site is allowed: no other host, no protocol-relative address, no
 * backslash tricks, and never back to an authentication screen. Anything else falls back to the given default.
 */
export function safeRedirect(target: unknown, fallback = "/"): string {
  if (typeof target !== "string") return fallback;
  const value = target.trim();
  if (!value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return fallback;
  let parsed: URL;
  try { parsed = new URL(value, "https://vardren.invalid"); } catch { return fallback; }
  if (parsed.origin !== "https://vardren.invalid") return fallback;
  if (/^\/(auth|login|api\/auth)(\/|$)/i.test(parsed.pathname)) return fallback;
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}
