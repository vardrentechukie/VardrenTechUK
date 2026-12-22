import test from "node:test";
import assert from "node:assert/strict";
import { createCompanyTenant, tenantDisplayName, activateInvitedUser, ProvisioningRefused } from "../src/lib/identity/provision.ts";

const org = "3f9a1c2b-7d4e-4a10-9c55-0e1f2a3b4c5d";

test("a company tenant has password sign-in and an authenticator-app second factor, and a valid name", async () => {
  let seen;
  const id = await createCompanyTenant({ async createTenant(p) { seen = p; return { tenantId: "t-new" }; } }, org);
  assert.equal(id, "t-new");
  assert.match(seen.displayName, /^[A-Za-z][A-Za-z0-9-]{3,19}$/);
  assert.equal(seen.displayName, tenantDisplayName(org));
  assert.deepEqual(seen.emailSignInConfig, { enable: true, passwordRequired: true });
  assert.equal(seen.multiFactorConfig.providerConfigs[0].totpProviderConfig.adjacentIntervals, 1);
  assert.ok(!JSON.stringify(seen).includes("phone"));
});

const harness = (over = {}) => {
  const calls = [];
  const users = {
    async getUserByEmail(email) { calls.push(["get", email]); return over.existing ?? null; },
    async createUser(p) { calls.push(["create", p.email, p.emailVerified, p.disabled]); return { uid: "g1" }; },
    async deleteUser(uid) { calls.push(["delete", uid]); },
  };
  return { calls, deps: { users, isLinked: async () => over.linked ?? false, link: async (uid) => { calls.push(["link", uid]); if (over.linkFails) throw new Error("db down"); }, isBreached: async (p) => p === "breached-password-1" } };
};
const code = async (promise) => { try { await promise; } catch (e) { assert.ok(e instanceof ProvisioningRefused, String(e)); return e.code; } assert.fail("expected refusal"); };

test("activation creates a verified account and links it to the person", async () => {
  const { calls, deps } = harness();
  assert.equal(await activateInvitedUser(deps, { email: " Ann@Example.test ", name: "Ann", password: "correct horse battery" }), "g1");
  assert.deepEqual(calls, [["get", "ann@example.test"], ["create", "ann@example.test", true, false], ["link", "g1"]]);
});

test("short and breached passwords are refused before anything is created", async () => {
  const a = harness(); assert.equal(await code(activateInvitedUser(a.deps, { email: "a@b.test", name: "A", password: "short" })), "WEAK_PASSWORD"); assert.deepEqual(a.calls, []);
  const b = harness(); assert.equal(await code(activateInvitedUser(b.deps, { email: "a@b.test", name: "A", password: "breached-password-1" })), "BREACHED_PASSWORD"); assert.deepEqual(b.calls, []);
});

test("an existing linked account is never replaced; an unlinked leftover is", async () => {
  const linked = harness({ existing: { uid: "old" }, linked: true });
  assert.equal(await code(activateInvitedUser(linked.deps, { email: "a@b.test", name: "A", password: "correct horse battery" })), "ACCOUNT_EXISTS");
  assert.ok(!linked.calls.some((c) => c[0] === "delete" || c[0] === "create"));
  const orphan = harness({ existing: { uid: "old" }, linked: false });
  await activateInvitedUser(orphan.deps, { email: "a@b.test", name: "A", password: "correct horse battery" });
  assert.deepEqual(orphan.calls.map((c) => c[0]), ["get", "delete", "create", "link"]);
});

test("a failure to record the mapping removes the new provider account", async () => {
  const { calls, deps } = harness({ linkFails: true });
  await assert.rejects(activateInvitedUser(deps, { email: "a@b.test", name: "A", password: "correct horse battery" }), /db down/);
  assert.deepEqual(calls.map((c) => c[0]), ["get", "create", "link", "delete"]);
});
