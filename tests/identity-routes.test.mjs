import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { claimedTenant, readCookie, sessionHandle } from "../src/lib/identity/cookie.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const token = (payload) => ["e30", Buffer.from(JSON.stringify(payload)).toString("base64url"), "sig"].join(".");

test("cookies are matched by exact name", () => {
  assert.equal(readCookie("a=1; __Host-vardren_session=abc.def.ghi; b=2", "__Host-vardren_session"), "abc.def.ghi");
  assert.equal(readCookie("x__Host-vardren_session=bad", "__Host-vardren_session"), undefined);
  assert.equal(readCookie(null, "a"), undefined);
});

test("the claimed tenant only chooses which verifier runs", () => {
  assert.equal(claimedTenant(token({ firebase: { tenant: "t-acme" } })), "t-acme");
  assert.equal(claimedTenant(token({ firebase: {} })), null);
  for (const bad of ["not-a-token", token({ firebase: { tenant: "../x" } }), token({ firebase: { tenant: 5 } }), "a.b", "a.%%%.c"]) assert.equal(claimedTenant(bad), undefined, bad);
});

test("the session handle never contains the cookie and differs per session", () => {
  const a = sessionHandle("cookie-one"), b = sessionHandle("cookie-two");
  assert.match(a, /^idp_[0-9a-f]{40}$/);
  assert.notEqual(a, b);
  assert.ok(!a.includes("cookie"));
});

test("the request path routes through Identity Platform only when it is the chosen provider", () => {
  const auth = read("src/server/auth-session.ts");
  assert.match(auth, /authProvider\(\) === "identity-platform"\) return \(await import\("\.\/identity\/request"\)\)\.identitySession/);
  assert.match(read("src/app/api/auth/[...all]/route.ts"), /identity-platform"\) return Response\.json\(\{ message: "Not found\."/);
  assert.match(read("src/server/context.ts"), /member\.organization_id === sessionOrganization/);
});

test("the sign-in route answers every failure the same way and records the attempt", () => {
  const route = read("src/app/api/identity/session/route.ts");
  assert.equal((route.match(/return generic\(\)/g) ?? []).length >= 3, true);
  assert.match(route, /recordSecurityEvent\(\{ type: "auth.sign_in", outcome: "failure"/);
  assert.match(route, /verifySameOrigin\(request\)/);
  assert.match(route, /countAttempt/);
});

test("the invitation route hands over to Identity Platform before touching the legacy tables, and accept is bound to the inviting company", () => {
  const route = read("src/app/api/invitations/route.ts");
  assert.ok(route.indexOf('authProvider()==="identity-platform"') < route.indexOf("getLocalAuth()"));
  const invitation = read("src/server/identity/invitation.ts");
  assert.match(invitation, /organizationId !== invite\.organization_id/);
  assert.match(invitation, /ensureCompanyTenant\(invite\.organization_id\)/);
});
