/**
 * Decides whether a verified Identity Platform session may reach protected resources. The SDK has already checked the
 * signature, issuer, audience, expiry and revocation; this checks what Vardren requires on top, from the verified token only.
 * Roles and permissions are deliberately not read from the token: they change faster than a token lives and come from the database.
 */
export type VerifiedSession = {
  uid: string;
  email?: string;
  email_verified?: boolean;
  auth_time?: number;
  firebase?: { tenant?: string; sign_in_provider?: string; sign_in_second_factor?: string };
};

export type Expectation = {
  /** The tenant of the company being accessed. Null means the Vardren staff pool, which has no tenant. */
  tenantId: string | null;
  now?: number;
  maxSessionSeconds?: number;
  /** Set for sensitive actions: the person must have authenticated at most this many seconds ago. */
  recentSeconds?: number;
};

export type Assessment = { ok: true } | { ok: false; code: "TENANT_MISMATCH" | "EMAIL_UNVERIFIED" | "MFA_REQUIRED" | "SESSION_TOO_OLD" | "REAUTH_REQUIRED" | "ANONYMOUS"; reason: string };

export function assessSession(session: VerifiedSession, expected: Expectation): Assessment {
  const now = expected.now ?? Math.floor(Date.now() / 1000);
  const provider = session.firebase?.sign_in_provider;
  if (!provider || provider === "anonymous" || provider === "custom") return { ok: false, code: "ANONYMOUS", reason: "Anonymous and custom-token sign-ins are not accepted." };
  const tenant = session.firebase?.tenant ?? null;
  if (tenant !== expected.tenantId) return { ok: false, code: "TENANT_MISMATCH", reason: "This session belongs to a different organisation." };
  if (session.email_verified !== true) return { ok: false, code: "EMAIL_UNVERIFIED", reason: "The email address has not been verified." };
  if (session.firebase?.sign_in_second_factor !== "totp") return { ok: false, code: "MFA_REQUIRED", reason: "Authenticator app verification is required." };
  const authTime = session.auth_time;
  if (typeof authTime !== "number" || authTime > now + 60) return { ok: false, code: "SESSION_TOO_OLD", reason: "The sign-in time is not valid." };
  if (now - authTime > (expected.maxSessionSeconds ?? 8 * 3600)) return { ok: false, code: "SESSION_TOO_OLD", reason: "The session has passed its eight-hour limit." };
  if (expected.recentSeconds !== undefined && now - authTime > expected.recentSeconds) return { ok: false, code: "REAUTH_REQUIRED", reason: "Sign in again to continue with this action." };
  return { ok: true };
}
