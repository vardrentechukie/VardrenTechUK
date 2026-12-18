import test from "node:test";
import assert from "node:assert/strict";
const { nextReminderAction, reminderRules, DEFAULT_RULES, reminderReference } = await import("../src/domain/policy-reminders.ts");

const base = { issuedAt: "2026-12-01T09:00:00Z", rules: DEFAULT_RULES, acknowledged: false, active: true, onApprovedLeave: false, remindersSent: 0, lastReminderAt: null, escalated: false };
const at = (iso, extra = {}) => nextReminderAction({ ...base, now: iso, ...extra });

test("first reminder comes 7 days after issue, not before", () => {
  assert.equal(at("2026-12-07T09:00:00Z"), "none");
  assert.equal(at("2026-12-08T09:00:00Z"), "remind");
});
test("then weekly, at most three, then one escalation to the line manager", () => {
  assert.equal(at("2026-12-10T09:00:00Z", { remindersSent: 1, lastReminderAt: "2026-12-08T09:00:00Z" }), "none");
  assert.equal(at("2026-12-15T09:00:00Z", { remindersSent: 1, lastReminderAt: "2026-12-08T09:00:00Z" }), "remind");
  assert.equal(at("2026-12-29T09:00:00Z", { remindersSent: 3, lastReminderAt: "2026-12-22T09:00:00Z" }), "escalate");
  assert.equal(at("2026-12-25T09:00:00Z", { remindersSent: 3, lastReminderAt: "2026-12-22T09:00:00Z" }), "none", "escalation waits a week after the last reminder");
  assert.equal(at("2027-02-01T09:00:00Z", { remindersSent: 3, lastReminderAt: "2026-12-22T09:00:00Z", escalated: true }), "none", "escalates once only");
});
test("no reminder after acknowledgement, on approved leave, or once the person has left", () => {
  const late = "2026-12-30T09:00:00Z";
  assert.equal(at(late, { acknowledged: true }), "none");
  assert.equal(at(late, { onApprovedLeave: true }), "none");
  assert.equal(at(late, { active: false }), "none");
  assert.equal(at(late, { onApprovedLeave: true, remindersSent: 3, lastReminderAt: "2026-12-22T09:00:00Z" }), "none", "no escalation while on leave");
});
test("a return from leave resumes the schedule rather than sending a burst", () => {
  assert.equal(at("2027-01-20T09:00:00Z", { remindersSent: 1, lastReminderAt: "2026-12-08T09:00:00Z" }), "remind");
  assert.equal(at("2027-01-20T09:00:00Z", { remindersSent: 1, lastReminderAt: "2027-01-20T08:00:00Z" }), "none", "one reminder per sweep, then a full interval");
});
test("rules are configurable but clamped, and bad values fall back", () => {
  assert.deepEqual(reminderRules({ reminderFirstDays: "3", reminderEveryDays: 2, reminderMax: 5 }), { firstAfterDays: 3, everyDays: 2, max: 5 });
  assert.deepEqual(reminderRules({ reminderFirstDays: 0, reminderEveryDays: "x", reminderMax: 99 }), DEFAULT_RULES);
  assert.deepEqual(reminderRules(null), DEFAULT_RULES);
});
test("the state record reference is stable per policy version and person", () => {
  assert.equal(reminderReference("POL-0004", "2.1", "E100"), reminderReference("POL-0004", "2.1", "E100"));
  assert.notEqual(reminderReference("POL-0004", "2.1", "E100"), reminderReference("POL-0004", "2.2", "E100"));
});
