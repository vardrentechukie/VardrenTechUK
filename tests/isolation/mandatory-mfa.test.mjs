import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { fakeDb } from "../support/fake-db.mjs";

/** Two-step verification is mandatory for every account in every company, whatever the company's saved settings say. */
const { context } = await import("../../src/server/context.ts");

const ORG = randomUUID(), USER = randomUUID(), SITE = randomUUID();
function install({ twoFactorEnabled, settings }) {
  globalThis.__vardrenTestDb = fakeDb({
    app_users: [{ id: USER }],
    profiles: [{ id: USER, full_name: "Officer One", collar_number: "1", sia_licence: "" }],
    organizations: [{ id: ORG, name: "Company A", slug: "company-a", suspended_at: null }],
    organization_members: [{ organization_id: ORG, user_id: USER, role: "admin", role_id: "org-admin", disabled: false, support_until: null, support_grant_id: null, capabilities: [], qualifications: [], site_ids: [] }],
    sites: [{ id: SITE, organization_id: ORG, name: "Site A", active: true }],
    organization_settings: settings ? [{ organization_id: ORG, settings, revision: 1 }] : [],
  });
  const now = new Date();
  globalThis.__vardrenTestSession = { user: { id: USER, name: "Officer One", email: "o@example.invalid", twoFactorEnabled, updatedAt: new Date(now.getTime() - 3_600_000).toISOString() }, session: { id: randomUUID(), createdAt: new Date(now.getTime() - 60_000).toISOString() } };
}
const headers = new Headers({ "user-agent": "test" });
const refused = (code) => (error) => error?.status === 403 && error?.details?.code === code;

test("an account without an authenticator is refused, even when the company never switched the setting on", async () => {
  install({ twoFactorEnabled: false, settings: undefined });
  await assert.rejects(() => context(headers, ORG), refused("MFA_ENROLLMENT_REQUIRED"));
});

test("an account without an authenticator is refused when the company saved the setting as off", async () => {
  install({ twoFactorEnabled: false, settings: { security: { requireMfa: false, sessionHours: 8, idleMinutes: 60 } } });
  await assert.rejects(() => context(headers, ORG), refused("MFA_ENROLLMENT_REQUIRED"));
});

test("an account with an authenticator gets in", async () => {
  install({ twoFactorEnabled: true, settings: undefined });
  const ctx = await context(headers, ORG);
  assert.equal(ctx.organization.id, ORG);
});

test.after(() => { delete globalThis.__vardrenTestSession; delete globalThis.__vardrenTestDb; });
