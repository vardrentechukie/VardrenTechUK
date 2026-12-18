import test from "node:test";
import assert from "node:assert/strict";
const { addMonths, retentionDecision, consentValid, poolUntilFor, poolBlockers } = await import("../src/domain/candidate-retention.ts");
const R = { status: "rejected", outcomeAt: "2026-01-15", legalHold: false, consentAt: null, consentEvidence: null, withdrawnAt: null, poolUntil: null };

test("months are added without overflowing short months", () => {
  assert.equal(addMonths("2026-08-31", 6), "2027-02-28");
  assert.equal(addMonths("2026-12-18", 12), "2027-12-18");
});
test("unsuccessful candidates are kept for 6 months after the outcome, then erased", () => {
  assert.equal(retentionDecision(R, "2026-07-14").action, "keep");
  assert.equal(retentionDecision(R, "2026-07-15").action, "erase");
  assert.equal(retentionDecision(R, "2026-07-15").dueOn, "2026-07-15");
});
test("people still being considered, and people hired, are never erased by the job", () => {
  for (const status of ["applied", "screening", "interview", "offer", "vetting", "hired"]) assert.equal(retentionDecision({ ...R, status }, "2030-01-01").action, "keep");
});
test("a legal hold stops erasure and lifting it lets the job catch up", () => {
  assert.equal(retentionDecision({ ...R, legalHold: true }, "2027-01-01").action, "keep");
  assert.equal(retentionDecision({ ...R, legalHold: false }, "2027-01-01").action, "erase");
});
test("a missing outcome date never erases anyone", () => {
  assert.equal(retentionDecision({ ...R, outcomeAt: null }, "2030-01-01").action, "keep");
});
const POOL = { ...R, status: "talent-pool", consentAt: "2026-03-01", consentEvidence: "Written (email or form)", poolUntil: "2027-03-01" };
test("talent pool needs recorded consent, evidence and an unexpired period", () => {
  assert.equal(retentionDecision(POOL, "2026-12-18").action, "keep");
  assert.equal(consentValid({ ...POOL, consentEvidence: null }, "2026-12-18"), false);
  assert.equal(consentValid({ ...POOL, consentAt: null }, "2026-12-18"), false);
  assert.equal(poolUntilFor("2026-03-01"), "2027-03-01");
});
test("withdrawn consent drops them out of the pool at once, and they are erased only when the 6 months are up", () => {
  const withdrawn = { ...POOL, withdrawnAt: "2026-05-01", outcomeAt: "2026-11-20" };
  assert.equal(retentionDecision(withdrawn, "2026-12-18").action, "leave-pool");
  assert.equal(retentionDecision({ ...withdrawn, outcomeAt: "2026-01-15" }, "2026-12-18").action, "erase");
});
test("renewed consent after a withdrawal counts again", () => {
  assert.equal(consentValid({ ...POOL, withdrawnAt: "2026-04-01", consentAt: "2026-06-01", poolUntil: "2027-06-01" }, "2026-12-18"), true);
});
test("expired consent is not assumed to continue", () => {
  assert.equal(retentionDecision({ ...POOL, poolUntil: "2026-12-01", outcomeAt: "2026-01-15" }, "2026-12-18").action, "erase");
});
test("moving someone into the pool lists what is missing", () => {
  assert.equal(poolBlockers(POOL, "2026-12-18").length, 0);
  assert.equal(poolBlockers({ consentAt: null, consentEvidence: null, withdrawnAt: null, poolUntil: null }, "2026-12-18").length, 2);
  assert.match(poolBlockers({ ...POOL, withdrawnAt: "2026-05-01" }, "2026-12-18")[0], /withdrawn/);
});
