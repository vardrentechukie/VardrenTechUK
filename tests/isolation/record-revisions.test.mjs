import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { fakeDb } from "../support/fake-db.mjs";

/** The history of an incident or notebook entry is visible only to people who may read the record, and only within their company. */
const { recordRevisions } = await import("../../src/server/workspace.ts");
const { adminSettingsSchema } = await import("../../src/domain/admin.ts");

const A = randomUUID(), B = randomUUID(), author = randomUUID(), other = randomUUID(), siteA = randomUUID(), siteB = randomUUID();
const incident = (org, site, reference, category = "Theft") => ({ id: randomUUID(), organization_id: org, site_id: site, reference, category, reported_by: author });
const revision = (org, reference, type, n, previous) => ({ id: randomUUID(), organization_id: org, record_type: type, reference, revision: n, changed_at: new Date().toISOString(), previous });
function ctxFor(user, capabilities, { sites = [{ id: siteA }], restricted = [] } = {}) {
  const db = fakeDb({
    incidents: [incident(A, siteA, "INC-A"), incident(A, siteA, "INC-R", "Safeguarding"), incident(B, siteB, "INC-B")],
    operational_records: [{ id: randomUUID(), organization_id: A, record_type: "notebook", reference: "NB-1", created_by: author, payload: { siteId: siteA, state: "draft" } }],
    record_revisions: [
      revision(A, "INC-A", "incidents", 1, { details: { summary: "first wording" } }), revision(A, "INC-A", "incidents", 2, { details: { summary: "second wording" } }),
      revision(A, "INC-R", "incidents", 1, { details: { summary: "restricted" } }), revision(B, "INC-B", "incidents", 1, { details: { summary: "COMPANY-B-PRIVATE" } }),
      revision(A, "NB-1", "notebook", 1, { payload: { text: "seen at 10:05" } }),
    ],
    audit_events: [],
  });
  globalThis.__vardrenTestDb = db;
  return { db, user: { id: user }, organization: { id: A }, sites, capabilities, settings: { ...adminSettingsSchema.parse({}), restrictedCategories: restricted, disabledApps: [] }, officer: { id: user, name: "X" } };
}
const notFound = (error) => error?.status === 404;

test("the reporter sees an incident's earlier wording, newest first, and the view is audited", async () => {
  const ctx = ctxFor(author, ["ops.core"]);
  const history = await recordRevisions(ctx, { type: "incident", reference: "INC-A" });
  assert.deepEqual(history.map((item) => item.revision), [2, 1]);
  assert.equal(history[1].previous.summary, "first wording");
  assert.ok(ctx.db.store.tables.audit_events.some((event) => event.action === "Record history viewed"));
});

test("another company's incident history cannot be read, even by reference", async () => {
  await assert.rejects(() => recordRevisions(ctxFor(author, ["ops.supervise"]), { type: "incident", reference: "INC-B" }), notFound);
});

test("a restricted category's history is hidden from people who may not read the incident", async () => {
  await assert.rejects(() => recordRevisions(ctxFor(other, ["ops.core"], { restricted: ["Safeguarding"] }), { type: "incident", reference: "INC-R" }), notFound);
  assert.equal((await recordRevisions(ctxFor(other, ["ops.supervise"], { restricted: ["Safeguarding"] }), { type: "incident", reference: "INC-R" })).length, 1);
});

test("a site the person cannot access hides the history", async () => {
  await assert.rejects(() => recordRevisions(ctxFor(author, ["ops.core"], { sites: [{ id: siteB }] }), { type: "incident", reference: "INC-A" }), notFound);
});

test("notebook history is for its author and supervisors only", async () => {
  assert.equal((await recordRevisions(ctxFor(author, ["ops.core"]), { type: "notebook", reference: "NB-1" })).length, 1);
  await assert.rejects(() => recordRevisions(ctxFor(other, ["ops.core"]), { type: "notebook", reference: "NB-1" }), notFound);
  assert.equal((await recordRevisions(ctxFor(other, ["ops.supervise", "ops.core"]), { type: "notebook", reference: "NB-1" })).length, 1);
});
