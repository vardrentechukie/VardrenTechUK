import test from "node:test";
import assert from "node:assert/strict";
import { offboardingBlockers } from "../src/domain/offboarding.ts";

const ok = { lastDay: "2026-12-10", equipmentReturned: true, holidayPaid: true, finalPay: "Pay to 10 Dec plus 12 hours holiday" };
test("a complete leaver on or after the last day has no blockers", () => {
  assert.deepEqual(offboardingBlockers(ok, "2026-12-18"), []);
  assert.deepEqual(offboardingBlockers(ok, "2026-12-10"), []);
});
test("an empty record lists every missing item", () => assert.equal(offboardingBlockers({}, "2026-12-18").length, 4));
test("it cannot be completed before the last working day", () => {
  const r = offboardingBlockers({ ...ok, lastDay: "2026-12-30" }, "2026-12-18");
  assert.equal(r.length, 1); assert.match(r[0], /2026-12-30/);
});
test("the exit interview is offered, not required, and blank payroll text does not count", () => {
  assert.deepEqual(offboardingBlockers({ ...ok, exitInterview: false }, "2026-12-18"), []);
  assert.deepEqual(offboardingBlockers({ ...ok, finalPay: "  " }, "2026-12-18"), ["final payroll instructions"]);
  assert.deepEqual(offboardingBlockers({ ...ok, lastDay: "tomorrow" }, "2026-12-18"), ["the last working day"]);
});
