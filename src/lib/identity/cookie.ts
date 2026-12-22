import { createHash } from "node:crypto";

/** Reads one cookie from a Cookie header. Names are matched exactly. */
export function readCookie(header: string | null | undefined, name: string): string | undefined {
  for (const part of (header ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index > 0 && part.slice(0, index).trim() === name) return part.slice(index + 1).trim() || undefined;
  }
  return undefined;
}

/**
 * Which tenant a session cookie claims to be for, read WITHOUT trusting it. It is used only to pick which tenant's verifier
 * to run; that verifier then checks the signature and requires the same tenant, so a forged claim only ever fails.
 * Returns null for the staff pool (no tenant claim) and undefined when the cookie is not a readable token.
 */
export function claimedTenant(cookie: string): string | null | undefined {
  const parts = cookie.split(".");
  if (parts.length !== 3 || cookie.length > 8000) return undefined;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { firebase?: { tenant?: unknown } };
    const tenant = payload?.firebase?.tenant;
    if (tenant === undefined || tenant === null) return null;
    return typeof tenant === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(tenant) ? tenant : undefined;
  } catch { return undefined; }
}

/** A stable, non-reversible handle for one session, used for device rows and locks. The cookie itself is never stored. */
export const sessionHandle = (cookie: string) => "idp_" + createHash("sha256").update(cookie).digest("hex").slice(0, 40);
