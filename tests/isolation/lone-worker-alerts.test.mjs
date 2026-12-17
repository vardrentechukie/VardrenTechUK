import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { fakeDb } from "../support/fake-db.mjs";

/**
 * An overdue lone-worker timer must never be lost: delivery is tracked on the timer, retried with a delay, and a final failure is
 * written to the audit trail. Run by npm run test:isolation.
 */
const { sweepLoneWorkers, ALERT_MAX_ATTEMPTS } = await import("../../src/server/field-ops.ts");

const ORG = randomUUID(), LEAD = randomUUID();
const past = () => new Date(Date.now() - 60_000).toISOString();
const timer = (data = {}, status = "active") => ({ id: randomUUID(), organization_id: ORG, collection: "lone-worker", reference: "LWT-" + randomUUID().slice(0, 6), status, version: 1, employee_id: randomUUID(), data: { dueAt: past(), ...data } });
const members = (role = "controller") => [{ organization_id: ORG, user_id: LEAD, role, disabled: false }];
function setup({ rows, people = members() }) {
  const db = fakeDb({ suite_records: rows, organization_members: people, operational_records: [], suite_record_history: [], audit_events: [] });
  const control = { failNotifications: false };
  const wrapped = { ...db, from: (table) => table === "operational_records" && control.failNotifications ? { insert: async () => ({ data: null, error: { message: "database unavailable" } }) } : db.from(table) };
  return { db: wrapped, raw: db, control, row: (id) => db.store.tables.suite_records.find((item) => item.id === id) };
}
const quiet = (fn) => async () => { const original = console.error; console.error = () => {}; try { await fn(); } finally { console.error = original; } };

test("an overdue timer alerts control and records that it was delivered", async () => {
  const t = timer(); const { db, raw, row } = setup({ rows: [t] });
  assert.equal(await sweepLoneWorkers(db, ORG), 1);
  const saved = row(t.id);
  assert.equal(saved.status, "overdue");
  assert.equal(saved.data.alertPending, false);
  assert.ok(saved.data.alertDeliveredAt);
  assert.equal(raw.store.tables.operational_records.length, 1);
  assert.ok(raw.store.tables.audit_events.some((event) => event.action === "Lone worker check overdue"));
  assert.equal(await sweepLoneWorkers(db, ORG), 0, "a delivered alert is not sent twice");
  assert.equal(raw.store.tables.operational_records.length, 1);
});

test("a failed delivery stays pending, is not lost, and is retried once the delay has passed", quiet(async () => {
  const t = timer(); const { db, raw, control, row } = setup({ rows: [t] });
  control.failNotifications = true;
  assert.equal(await sweepLoneWorkers(db, ORG), 0);
  assert.equal(row(t.id).status, "overdue");
  assert.equal(row(t.id).data.alertPending, true);
  assert.equal(row(t.id).data.alertAttempts, 1);
  assert.match(row(t.id).data.alertError, /unavailable|save/i);
  control.failNotifications = false;
  assert.equal(await sweepLoneWorkers(db, ORG), 0, "the retry waits for its delay");
  row(t.id).data.alertRetryAt = past();
  assert.equal(await sweepLoneWorkers(db, ORG), 1);
  assert.equal(row(t.id).data.alertPending, false);
  assert.equal(row(t.id).data.alertAttempts, 2);
  assert.equal(raw.store.tables.operational_records.length, 1);
}));

test("with nobody to alert the timer stays pending instead of counting as alerted", quiet(async () => {
  const t = timer(); const { db, row } = setup({ rows: [t], people: members("officer") });
  assert.equal(await sweepLoneWorkers(db, ORG), 0);
  assert.equal(row(t.id).data.alertPending, true);
  assert.match(row(t.id).data.alertError, /could be alerted/);
}));

test("after the last attempt the failure is recorded for audit and retries stop", quiet(async () => {
  const t = timer(); const { db, raw, control, row } = setup({ rows: [t] });
  control.failNotifications = true;
  for (let i = 0; i < ALERT_MAX_ATTEMPTS; i += 1) { await sweepLoneWorkers(db, ORG); row(t.id).data.alertRetryAt = past(); }
  assert.equal(row(t.id).data.alertPending, false);
  assert.ok(row(t.id).data.alertFailedAt);
  assert.ok(raw.store.tables.audit_events.some((event) => event.action === "Lone worker alert could not be delivered"));
  const attempts = row(t.id).data.alertAttempts;
  await sweepLoneWorkers(db, ORG);
  assert.equal(row(t.id).data.alertAttempts, attempts);
}));

test("timers that were already overdue before this change are not alerted again", async () => {
  const t = timer({ alertedAt: past() }, "overdue"); const { db, raw } = setup({ rows: [t] });
  assert.equal(await sweepLoneWorkers(db, ORG), 0);
  assert.equal(raw.store.tables.operational_records.length, 0);
});

test("a person who checks in before the sweep is not alerted", async () => {
  const t = timer({}, "safe"); const { db, raw } = setup({ rows: [t] });
  assert.equal(await sweepLoneWorkers(db, ORG), 0);
  assert.equal(raw.store.tables.operational_records.length, 0);
});
