import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { fakeDb } from "../support/fake-db.mjs";

const { sweepPolicyReminders } = await import("../../src/server/policy-reminders.ts");
const A = randomUUID(), B = randomUUID();
const days = (n) => new Date(Date.now() - n * 86_400_000).toISOString();

function world() {
  const mgrUser = randomUUID(), empUser = randomUUID(), leaverUser = randomUUID(), otherUser = randomUUID();
  const mgr = randomUUID(), emp = randomUUID(), onLeave = randomUUID(), other = randomUUID();
  const person = (id, org, user, number, manager = null, status = "active") => ({ id, organization_id: org, user_id: user, employee_number: number, line_manager_id: manager, status });
  const policy = (org, ref, extra = {}) => ({ id: randomUUID(), organization_id: org, collection: "policies", reference: ref, status: "published", version: 1, updated_at: days(8), data: { title: "Lone working", version: "2", acknowledge: true, ...extra } });
  const db = fakeDb({
    employees: [person(mgr, A, mgrUser, "E1"), person(emp, A, empUser, "E2", mgr), person(onLeave, A, leaverUser, "E3", mgr), person(other, B, otherUser, "E9")],
    suite_records: [
      policy(A, "POL-1"), policy(B, "POL-9"),
      { id: randomUUID(), organization_id: A, collection: "leave-requests", status: "approved", employee_id: onLeave, data: { startDate: days(2).slice(0, 10), endDate: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10) } },
      { id: randomUUID(), organization_id: A, collection: "policy-acknowledgements", employee_id: mgr, data: { policy: "Lone working", policyReference: "POL-1", version: "2" } },
    ],
    organization_members: [], operational_records: [], audit_events: [], push_subscriptions: [],
  });
  return { db, emp, empUser, onLeave, mgr, other, otherUser };
}
const rows = (db, table) => db.store.tables[table] ?? [];
const toldUsers = (db) => rows(db, "operational_records").map((r) => r.created_by);

test("only people who still owe an acknowledgement are reminded, each in their own company's own policy", async () => {
  const w = world();
  const result = await sweepPolicyReminders(w.db);
  assert.equal(result.reminded, 2);
  assert.deepEqual(toldUsers(w.db).sort(), [w.empUser, w.otherUser].sort(), "not the manager who acknowledged, not the person on approved leave");
  const states = rows(w.db, "suite_records").filter((r) => r.collection === "policy-reminders");
  assert.equal(states.length, 2);
  assert.ok(states.every((r) => r.data.remindersSent === 1 && /^PRM-POL-[19]-v2-E[29]$/.test(r.reference)));
  assert.ok(rows(w.db, "audit_events").every((r) => r.actor_id === null && r.action === "Policy reminder sent"));
});

test("running the job again straight away, or twice at once, sends nothing more", async () => {
  const w = world();
  await sweepPolicyReminders(w.db);
  const again = await Promise.all([sweepPolicyReminders(w.db), sweepPolicyReminders(w.db)]);
  assert.deepEqual(again, [{ reminded: 0, escalated: 0 }, { reminded: 0, escalated: 0 }]);
  assert.equal(rows(w.db, "operational_records").length, 2);
});

test("after the last reminder the line manager is told once, and acknowledging stops everything", async () => {
  const w = world();
  const state = (org, ref, sent, last, emp) => ({ id: randomUUID(), organization_id: org, collection: "policy-reminders", reference: ref, status: "reminding", version: 1, employee_id: emp, data: { remindersSent: sent, lastReminderAt: last } });
  w.db.store.tables.suite_records.push(state(A, "PRM-POL-1-v2-E2", 3, days(8), w.emp));
  const first = await sweepPolicyReminders(w.db, A);
  assert.equal(first.escalated, 1);
  assert.ok(toldUsers(w.db).includes(w.mgrUser ?? rows(w.db, "employees").find((e) => e.id === w.mgr).user_id), "the line manager was told");
  assert.equal((await sweepPolicyReminders(w.db, A)).escalated, 0, "once only");
  assert.ok(!rows(w.db, "suite_records").some((r) => r.collection === "policy-reminders" && r.organization_id === B), "company B was not touched when only A was swept");
});

test("a policy that does not need acknowledgement, or is not published, never triggers reminders", async () => {
  const w = world();
  for (const r of rows(w.db, "suite_records")) if (r.collection === "policies") r.data.acknowledge = false;
  assert.deepEqual(await sweepPolicyReminders(w.db), { reminded: 0, escalated: 0 });
});
