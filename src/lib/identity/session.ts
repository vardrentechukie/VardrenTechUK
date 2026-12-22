import { assessSession, type Assessment, type VerifiedSession } from "./assurance.ts";
import { sessionSeconds } from "./config.ts";

/** The parts of an Admin SDK Auth (project or tenant) that session handling uses, so it can be tested without Google. */
export type AuthLike = {
  verifyIdToken(token: string, checkRevoked?: boolean): Promise<VerifiedSession>;
  createSessionCookie(idToken: string, options: { expiresIn: number }): Promise<string>;
  verifySessionCookie(cookie: string, checkRevoked?: boolean): Promise<VerifiedSession>;
};

/** How recently the person must have completed sign-in (password and authenticator) to be given a new session. */
export const freshSignInSeconds = 5 * 60;

export class SessionRefused extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}

const refuse = (found: Assessment) => { if (!found.ok) throw new SessionRefused(found.code, found.reason); };

/**
 * Exchange a just-completed browser sign-in for a server session. The ID token must belong to this company's tenant, be
 * revocation-checked, carry the authenticator step and be minutes old, so a stolen older token cannot start a session.
 * A new cookie is always issued: the browser never keeps a session identifier from before sign-in.
 */
export async function startSession(auth: AuthLike, tenantId: string | null, idToken: string, now = Math.floor(Date.now() / 1000)) {
  if (typeof idToken !== "string" || idToken.length < 20 || idToken.length > 6000) throw new SessionRefused("BAD_TOKEN", "The sign-in could not be verified.");
  let verified: VerifiedSession;
  try { verified = await auth.verifyIdToken(idToken, true); } catch { throw new SessionRefused("BAD_TOKEN", "The sign-in could not be verified."); }
  refuse(assessSession(verified, { tenantId, now, recentSeconds: freshSignInSeconds }));
  const cookie = await auth.createSessionCookie(idToken, { expiresIn: sessionSeconds * 1000 });
  return { cookie, uid: verified.uid, expiresInSeconds: sessionSeconds };
}

/** Verify a session cookie on a protected request: signature, expiry and revocation by the SDK, then Vardren's own rules. */
export async function readSession(auth: AuthLike, tenantId: string | null, cookie: string | undefined, options: { recentSeconds?: number; now?: number } = {}) {
  if (!cookie) throw new SessionRefused("NO_SESSION", "Sign in to Vardren.");
  let verified: VerifiedSession;
  try { verified = await auth.verifySessionCookie(cookie, true); } catch { throw new SessionRefused("NO_SESSION", "Your session has expired or was revoked. Sign in again."); }
  refuse(assessSession(verified, { tenantId, now: options.now, recentSeconds: options.recentSeconds }));
  return verified;
}

/**
 * The session cookie. The __Host- prefix makes browsers refuse it unless it is Secure, has no Domain and Path=/, so another
 * subdomain cannot set or overwrite it. Local development over http cannot use the prefix.
 */
export function sessionCookie(secure: boolean) {
  return {
    name: secure ? "__Host-vardren_session" : "vardren_session",
    options: { httpOnly: true, secure, sameSite: "lax" as const, path: "/", maxAge: sessionSeconds },
  };
}
