import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { authProvider, identityProjectId } from "../src/lib/identity/config.ts";
import { safeRedirect } from "../src/lib/identity/redirect.ts";
import { assessSession } from "../src/lib/identity/assurance.ts";
import { sanitiseDetail } from "../src/lib/identity/security-events.ts";

const now = 1_800_000_000;
const good = { uid: "u1", email: "a@example.test", email_verified: true, auth_time: now - 60, firebase: { tenant: "t-acme", sign_in_provider: "password", sign_in_second_factor: "totp" } };

test("Better Auth stays the provider unless identity-platform is explicitly chosen", () => {
  assert.equal(authProvider({}), "better-auth");
  assert.equal(authProvider({ AUTH_PROVIDER: " Identity-Platform " }), "identity-platform");
  assert.throws(() => authProvider({ AUTH_PROVIDER: "firebase" }));
});

test("the Google project id is required and validated, never defaulted", () => {
  assert.throws(() => identityProjectId({}));
  assert.throws(() => identityProjectId({ GCP_PROJECT_ID: "Bad Project" }));
  assert.equal(identityProjectId({ GCP_PROJECT_ID: "vardren-tech-uk" }), "vardren-tech-uk");
});

test("a complete session for the right company is accepted", () => assert.deepEqual(assessSession(good, { tenantId: "t-acme", now }), { ok: true }));

test("a token from another company's tenant is refused (cross-tenant substitution)", () => {
  assert.equal(assessSession(good, { tenantId: "t-other", now }).code, "TENANT_MISMATCH");
  assert.equal(assessSession(good, { tenantId: null, now }).code, "TENANT_MISMATCH");
  assert.equal(assessSession({ ...good, firebase: { ...good.firebase, tenant: undefined } }, { tenantId: "t-acme", now }).code, "TENANT_MISMATCH");
});

test("a staff-pool session only works for the staff pool", () => {
  const staff = { ...good, firebase: { sign_in_provider: "password", sign_in_second_factor: "totp" } };
  assert.deepEqual(assessSession(staff, { tenantId: null, now }), { ok: true });
  assert.equal(assessSession(staff, { tenantId: "t-acme", now }).code, "TENANT_MISMATCH");
});

test("no authenticator step means no access, even with a valid password sign-in", () => {
  assert.equal(assessSession({ ...good, firebase: { tenant: "t-acme", sign_in_provider: "password" } }, { tenantId: "t-acme", now }).code, "MFA_REQUIRED");
  assert.equal(assessSession({ ...good, firebase: { ...good.firebase, sign_in_second_factor: "phone" } }, { tenantId: "t-acme", now }).code, "MFA_REQUIRED");
});

test("unverified email, anonymous and custom-token sign-ins are refused", () => {
  assert.equal(assessSession({ ...good, email_verified: false }, { tenantId: "t-acme", now }).code, "EMAIL_UNVERIFIED");
  for (const provider of ["anonymous", "custom", undefined]) assert.equal(assessSession({ ...good, firebase: { ...good.firebase, sign_in_provider: provider } }, { tenantId: "t-acme", now }).code, "ANONYMOUS");
});

test("the eight-hour limit and recent-sign-in requirement are enforced", () => {
  assert.equal(assessSession({ ...good, auth_time: now - 8 * 3600 - 1 }, { tenantId: "t-acme", now }).code, "SESSION_TOO_OLD");
  assert.equal(assessSession({ ...good, auth_time: now + 3600 }, { tenantId: "t-acme", now }).code, "SESSION_TOO_OLD");
  assert.equal(assessSession({ ...good, auth_time: now - 1000 }, { tenantId: "t-acme", now, recentSeconds: 900 }).code, "REAUTH_REQUIRED");
  assert.deepEqual(assessSession({ ...good, auth_time: now - 100 }, { tenantId: "t-acme", now, recentSeconds: 900 }), { ok: true });
});

test("redirects stay on this site and never loop back into authentication", () => {
  for (const bad of ["https://evil.example/x", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/login", "/auth/mfa", "/api/auth/x", "/a\nb", 5, null, "https:/evil.example"]) assert.equal(safeRedirect(bad, "/home"), "/home", String(bad));
  assert.equal(safeRedirect("/company/roster?week=3#top", "/home"), "/company/roster?week=3#top");
});

test("security event details can never carry a credential", () => {
  for (const key of ["password", "newPassword", "reset_code", "totp", "access_token", "mfa_secret", "cookie", "session_id", "apiKey"]) assert.throws(() => sanitiseDetail({ [key]: "x" }), key);
  assert.deepEqual(sanitiseDetail({ postcode: "AB1 2CD", method: "totp", count: 2 }), { postcode: "AB1 2CD", method: "totp", count: 2 });
  assert.throws(() => sanitiseDetail({ nested: { a: 1 } }));
});

test("the foundation migration is append-only, hash-chained and closed to the browser roles", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261222010000_identity_platform_foundation.sql", import.meta.url), "utf8");
  for (const needle of ["enable row level security", "revoke all on public.security_events from anon, authenticated", "revoke all on public.user_identities from anon, authenticated", "before update or delete", "before truncate", "security_events_verify"]) assert.ok(sql.includes(needle), needle);
  assert.ok(!/drop table|delete from|truncate table/i.test(sql.replace(/--.*$/gm, "")), "must be additive");
});
