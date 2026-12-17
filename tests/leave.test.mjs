import test from "node:test";
import assert from "node:assert/strict";
import { leaveYear, entitlement, hoursInYear, leaveBalance, monthNumber } from "../src/domain/leave.ts";

test("leave years start in the chosen month", () => {
  assert.deepEqual(leaveYear("2026-12-17", 1), { start: "2026-01-01", end: "2026-12-31", label: "2026" });
  assert.deepEqual(leaveYear("2026-02-10", 4), { start: "2025-04-01", end: "2026-03-31", label: "2025/26" });
  assert.deepEqual(leaveYear("2026-04-01", 4), { start: "2026-04-01", end: "2027-03-31", label: "2026/27" });
  assert.equal(monthNumber("April"), 4); assert.equal(monthNumber("nonsense"), 1);
});
test("a full-year worker gets at least the statutory 5.6 weeks", () => {
  const year = leaveYear("2026-06-01", 1);
  assert.equal(entitlement({ year, weeklyHours: 40 }).hours, 224);
  assert.equal(entitlement({ year, weeklyHours: 40, holidayWeeks: 4 }).hours, 224);
  assert.equal(entitlement({ year, weeklyHours: 40, holidayWeeks: 6 }).hours, 240);
  assert.equal(entitlement({ year, weeklyHours: 24, extraHours: 8 }).hours, 142.4);
});
test("starters and leavers are pro-rated by days employed", () => {
  const year = leaveYear("2026-06-01", 1);
  const half = entitlement({ year, weeklyHours: 40, employmentStart: "2026-07-02" });
  assert.equal(half.hours, 112.3);
  assert.match(half.basis, /pro rata/);
  assert.equal(entitlement({ year, weeklyHours: 40, employmentEnd: "2026-03-31" }).hours, 55.2);
});
test("irregular hours accrue 12.07 per cent of hours worked", () => {
  const e = entitlement({ year: leaveYear("2026-06-01", 1), weeklyHours: 0, irregularHoursWorked: 1000 });
  assert.equal(e.hours, 120.7);
});
test("a request is apportioned across a leave-year boundary", () => {
  const year = leaveYear("2026-12-17", 1);
  assert.equal(hoursInYear({ startDate: "2026-12-30", endDate: "2027-01-02", hours: 32 }, year), 16);
  assert.equal(hoursInYear({ startDate: "2027-01-05", endDate: "2027-01-06", hours: 16 }, year), 0);
  assert.equal(hoursInYear({ startDate: "2026-12-05", endDate: "2026-12-01", hours: 16 }, year), 0);
});
test("balance counts approved and pending leave and ignores declined", () => {
  const b = leaveBalance({ year: leaveYear("2026-06-01", 1), label: "2026", weeklyHours: 40, requests: [
    { status: "approved", startDate: "2026-03-01", endDate: "2026-03-05", hours: 40 },
    { status: "submitted", startDate: "2026-08-03", endDate: "2026-08-07", hours: 40 },
    { status: "declined", startDate: "2026-09-01", endDate: "2026-09-02", hours: 16 },
  ] });
  assert.equal(b.approvedHours, 40); assert.equal(b.pendingHours, 40); assert.equal(b.remainingHours, 144);
});
