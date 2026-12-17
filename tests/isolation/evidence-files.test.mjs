import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { fakeDb } from "../support/fake-db.mjs";

/** Evidence uploads must really be the type they claim, and the evidence list must not drop items past 1000. */
const { createEvidence, evidenceList } = await import("../../src/server/evidence.ts");
const { adminSettingsSchema } = await import("../../src/domain/admin.ts");

const A = randomUUID(), user = randomUUID(), site = randomUUID();
function ctxWith(rows = []) {
  const db = fakeDb({ evidence_items: rows, evidence_custody_events: [], incidents: [], audit_events: [] });
  const capped = { ...db, from: (table) => { const q = db.from(table); const run = q.run.bind(q); q.run = () => { const r = run(); if (Array.isArray(r.data) && q.max === undefined) r.data = r.data.slice(0, 1000); return r; }; return q; } };
  globalThis.__vardrenTestDb = capped;
  const capabilities = ["evidence", "ops.core"];
  return { db: capped, user: { id: user, name: "A" }, organization: { id: A, name: "A", slug: "a" }, officer: { id: user, name: "A", role: "admin", capabilities, roleId: "org-admin", qualifications: [] }, support: null, sites: [{ id: site, name: "S" }], capabilities, settings: adminSettingsSchema.parse({}), roleId: "org-admin" };
}
const input = (file) => ({ file, title: "Photo of door", kind: "photo", siteId: site, categories: [] });
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 1, 2, 3, 4]);

test("a file whose contents do not match its declared type is refused and nothing is stored", async () => {
  const ctx = ctxWith();
  const fake = new File([new TextEncoder().encode("<html><script>alert(1)</script></html>")], "photo.png", { type: "image/png" });
  await assert.rejects(() => createEvidence(ctx, input(fake)), (error) => error.status === 400 && /do not match/.test(error.message));
  assert.equal(ctx.db.store.tables.evidence_items.length, 0);
});

test("a genuine file is stored", async () => {
  const ctx = ctxWith();
  const result = await createEvidence(ctx, input(new File([png], "photo.png", { type: "image/png" })));
  assert.ok(result);
  assert.equal(ctx.db.store.tables.evidence_items.length, 1);
});

test("the evidence list returns every item, past the 1000-row API cap", async () => {
  const rows = Array.from({ length: 1250 }, (_, n) => ({ id: randomUUID(), organization_id: A, site_id: site, reference: `EVD-${n}`, owner_id: user, title: `Item ${n}`, kind: "photo", copy_type: "original", sha256: null, size_bytes: 1, metadata: {}, categories: [], retention: null, created_at: new Date(1_700_000_000_000 + n * 1000).toISOString() }));
  const list = await evidenceList(ctxWith(rows));
  assert.equal(list.length, 1250);
});
