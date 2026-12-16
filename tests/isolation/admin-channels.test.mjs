import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { fakeDb } from "../support/fake-db.mjs";

/**
 * The administration "Communications" screen now manages shared channels in the chat tables (the old messaging system is
 * retired). Company A's administrator must see and change only company A's shared channels.
 */
const { administration } = await import("../../src/server/administration.ts");
const { roles } = await import("../../src/config/roles.ts");
const { adminSettingsSchema } = await import("../../src/domain/admin.ts");

const A = randomUUID(), B = randomUUID(), userA = randomUUID(), siteA = randomUUID(), siteB = randomUUID();
const MARK = "COMPANY-B-PRIVATE";
const channel = (org, kind, name, extra = {}) => ({ id: randomUUID(), organization_id: org, kind, access: "organisation", posting: "all", name, site_id: null, restricted: false, archived_at: null, created_at: new Date().toISOString(), ...extra });
const ownRegional = channel(A, "regional", "North");
const ownDirect = channel(A, "direct", "Direct", { access: "members" });
const otherCompany = channel(B, "announcement", MARK);

function setup() {
  const db = fakeDb({ chat_channels: [ownRegional, ownDirect, otherCompany], audit_events: [], sites: [{ id: siteA, organization_id: A, name: "Site A", active: true }, { id: siteB, organization_id: B, name: MARK, active: true }] });
  globalThis.__vardrenTestDb = db;
  const capabilities = [...new Set(roles.flatMap((role) => role.caps))];
  const ctx = {
    db, user: { id: userA, name: "Admin A", email: "a@example.invalid" }, organization: { id: A, name: "Company A", slug: "company-a" },
    officer: { id: userA, name: "Admin A", collarNumber: "", siaLicence: "", organisationId: A, role: "admin", capabilities, roleId: "org-admin", qualifications: [] },
    support: null, sites: [{ id: siteA, organization_id: A, name: "Site A" }], capabilities, settings: adminSettingsSchema.parse({}), roleId: "org-admin", sessionId: randomUUID(),
  };
  return { db, ctx };
}
async function refused(promise) { try { await promise; return null; } catch (error) { return error.status ?? 500; } }

test("the channel list shows only this company's shared channels", async () => {
  const { ctx } = setup();
  const list = await administration(ctx, "admin.channels", null);
  assert.deepEqual(list.map((item) => item.id), [ownRegional.id]);
  assert.equal(JSON.stringify(list).includes(MARK), false);
});

test("a new channel is created in the chat tables for this company", async () => {
  const { ctx, db } = setup();
  const { id } = await administration(ctx, "admin.saveChannel", { name: "Gate team", kind: "site", siteId: siteA, restricted: false });
  const row = db.store.tables.chat_channels.find((item) => item.id === id);
  assert.equal(row.organization_id, A);
  assert.equal(row.access, "site");
  assert.equal(row.site_id, siteA);
  const announcement = await administration(ctx, "admin.saveChannel", { name: "Notices", kind: "announcement", restricted: false });
  assert.equal(db.store.tables.chat_channels.find((item) => item.id === announcement.id).posting, "supervisors");
});

test("another company's site cannot be used and its channels cannot be changed", async () => {
  const { ctx, db } = setup();
  assert.equal(await refused(administration(ctx, "admin.saveChannel", { name: "Theirs", kind: "site", siteId: siteB, restricted: false })), 400);
  assert.equal(await refused(administration(ctx, "admin.saveChannel", { id: otherCompany.id, name: "Renamed", kind: "announcement", restricted: true })), 404);
  assert.equal(await refused(administration(ctx, "admin.saveChannel", { id: ownDirect.id, name: "Renamed", kind: "regional", restricted: false })), 404);
  assert.equal(db.store.tables.chat_channels.find((item) => item.id === otherCompany.id).name, MARK);
});

test("archiving keeps the channel and its history", async () => {
  const { ctx, db } = setup();
  await administration(ctx, "admin.saveChannel", { id: ownRegional.id, name: "North", kind: "regional", restricted: false, archived: true });
  const row = db.store.tables.chat_channels.find((item) => item.id === ownRegional.id);
  assert.ok(row.archived_at);
  await administration(ctx, "admin.saveChannel", { id: ownRegional.id, name: "North", kind: "regional", restricted: false, archived: false });
  assert.equal(row.archived_at ?? db.store.tables.chat_channels.find((item) => item.id === ownRegional.id).archived_at, null);
});
