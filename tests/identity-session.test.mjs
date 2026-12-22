import test from "node:test";
import assert from "node:assert/strict";
import { startSession, readSession, sessionCookie, SessionRefused } from "../src/lib/identity/session.ts";

const now = 1_800_000_000;
const token = "x".repeat(40);
const claims = ({ firebase, ...over } = {}) => ({ uid: "u1", email: "a@example.test", email_verified: true, auth_time: now - 30, ...over, firebase: { tenant: "t-acme", sign_in_provider: "password", sign_in_second_factor: "totp", ...firebase } });
const fake = (verified, log = []) => ({
  async verifyIdToken(t, check) { log.push(["verifyIdToken", check]); if (verified instanceof Error) throw verified; return verified; },
  async createSessionCookie(t, o) { log.push(["createSessionCookie", o.expiresIn]); return "cookie-value"; },
  async verifySessionCookie(c, check) { log.push(["verifySessionCookie", check]); if (verified instanceof Error) throw verified; return verified; },
});
const code = async (promise) => { try { await promise; } catch (e) { assert.ok(e instanceof SessionRefused, String(e)); return e.code; } assert.fail("expected refusal"); };

test("a fresh sign-in with an authenticator step becomes an eight-hour server session, revocation checked", async () => {
  const log = [];
  const result = await startSession(fake(claims(), log), "t-acme", token, now);
  assert.equal(result.cookie, "cookie-value");
  assert.deepEqual(log, [["verifyIdToken", true], ["createSessionCookie", 8 * 3600 * 1000]]);
});

test("a token from another company, without MFA, or older than five minutes starts no session", async () => {
  assert.equal(await code(startSession(fake(claims()), "t-other", token, now)), "TENANT_MISMATCH");
  assert.equal(await code(startSession(fake(claims({ firebase: { sign_in_second_factor: undefined } })), "t-acme", token, now)), "MFA_REQUIRED");
  assert.equal(await code(startSession(fake(claims({ auth_time: now - 301 })), "t-acme", token, now)), "REAUTH_REQUIRED");
});

test("an invalid, revoked or oversized token is refused without revealing why", async () => {
  assert.equal(await code(startSession(fake(new Error("auth/id-token-revoked")), "t-acme", token, now)), "BAD_TOKEN");
  assert.equal(await code(startSession(fake(claims()), "t-acme", "short", now)), "BAD_TOKEN");
  assert.equal(await code(startSession(fake(claims()), "t-acme", "x".repeat(7000), now)), "BAD_TOKEN");
});

test("protected requests need a cookie that verifies, is revocation checked and passes the same rules", async () => {
  const log = [];
  assert.equal((await readSession(fake(claims(), log), "t-acme", "c", { now })).uid, "u1");
  assert.deepEqual(log, [["verifySessionCookie", true]]);
  assert.equal(await code(readSession(fake(claims()), "t-acme", undefined, { now })), "NO_SESSION");
  assert.equal(await code(readSession(fake(new Error("revoked")), "t-acme", "c", { now })), "NO_SESSION");
  assert.equal(await code(readSession(fake(claims()), "t-other", "c", { now })), "TENANT_MISMATCH");
  assert.equal(await code(readSession(fake(claims({ auth_time: now - 900 })), "t-acme", "c", { now, recentSeconds: 600 })), "REAUTH_REQUIRED");
});

test("the cookie is host-locked, HttpOnly and Secure in production", () => {
  const prod = sessionCookie(true);
  assert.equal(prod.name, "__Host-vardren_session");
  assert.deepEqual(prod.options, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 28800 });
  assert.equal(sessionCookie(false).options.secure, false);
});
