import test from "node:test";
import assert from "node:assert/strict";
import { buildPeopleReport, peopleReportRows } from "../src/domain/people-report.ts";

const e = (id, over = {}) => ({ id, status: "active", department: "Operations", employmentType: "permanent", siteIds: [], startDate: "2024-01-01", endDate: null, lineManagerId: null, ...over });
const asOf = "2026-12-17";
const run = (employees, absences = [], siteNames = {}) => buildPeopleReport({ employees, absences, siteNames, asOf });

test("headcount counts active and suspended people and splits onboarding out", () => {
  const r = run([e("a"), e("b", { status: "suspended" }), e("c", { status: "onboarding" }), e("d", { status: "leaver", endDate: "2026-06-01" }), e("x", { status: "applicant" })]);
  assert.equal(r.headcount.total, 2); assert.equal(r.headcount.onboarding, 1); assert.equal(r.headcount.suspended, 1);
});
test("sites use names, unknown ids and unassigned people are labelled", () => {
  const r = run([e("a", { siteIds: ["s1"] }), e("b", { siteIds: ["zz"] }), e("c")], [], { s1: "Docklands" });
  assert.deepEqual(r.headcount.bySite.map((c) => c.label).sort(), ["Docklands", "No site assigned", "Unknown site"]);
});
test("turnover is leavers over the average of start and end headcount", () => {
  const r = run([e("a"), e("b"), e("c", { startDate: "2020-01-01", status: "leaver", endDate: "2026-03-10" }), e("d", { startDate: "2026-05-01" })]);
  assert.equal(r.movement.leavers, 1); assert.equal(r.movement.joiners, 1);
  assert.equal(r.movement.startHeadcount, 3); assert.equal(r.movement.endHeadcount, 3);
  assert.equal(r.movement.turnoverPercent, 33.3);
  assert.equal(r.movement.months.length, 12); assert.equal(r.movement.months.at(-1).month, "2026-12");
  assert.equal(r.movement.months.find((m) => m.month === "2026-03").leavers, 1);
});
test("turnover is not reported when nobody was employed", () => { assert.equal(run([]).movement.turnoverPercent, null); });
test("people with no start date are excluded from movement and counted as a data quality gap", () => {
  const r = run([e("a", { startDate: null })]);
  assert.equal(r.dataQuality.missingStartDate, 1); assert.equal(r.movement.endHeadcount, 0);
});
test("length of service bands", () => {
  const r = run([e("a", { startDate: "2026-06-01" }), e("b", { startDate: "2025-06-01" }), e("c", { startDate: "2023-06-01" }), e("d", { startDate: "2015-06-01" })]);
  assert.deepEqual(r.service.map((c) => c.value), [1, 1, 1, 1]);
});
test("reporting lines count direct reports and flag oversized teams", () => {
  const team = Array.from({ length: 13 }, (_, i) => e(`t${i}`, { lineManagerId: "m1" }));
  const r = run([e("m1"), e("m2"), ...team, e("gone", { status: "leaver", endDate: "2026-01-01", lineManagerId: "m2" })]);
  assert.equal(r.reportingLines.managers, 1); assert.equal(r.reportingLines.largestTeam, 13); assert.equal(r.reportingLines.overLimit, 1);
  assert.equal(r.reportingLines.withoutManager, 2);
});
test("absence is clipped to the 90 day window and open absences are counted", () => {
  const people = [e("a"), e("b")];
  const r = run(people, [
    { employeeId: "a", type: "Sickness", startDate: "2026-12-10", endDate: "2026-12-11" },
    { employeeId: "a", type: "Sickness", startDate: "2026-01-01", endDate: "2026-01-20" },
    { employeeId: "b", type: "Lateness", startDate: "2026-12-16", endDate: null },
  ]);
  assert.equal(r.absence.episodes, 2); assert.equal(r.absence.days, 4); assert.equal(r.absence.peopleAffected, 2); assert.equal(r.absence.open, 1);
  assert.equal(r.absence.ratePercent, 2.2);
});
test("a bad as-of date is rejected and the CSV carries no names", () => {
  assert.throws(() => buildPeopleReport({ employees: [], absences: [], siteNames: {}, asOf: "17/12/2026" }));
  const rows = peopleReportRows(run([e("a")]));
  assert.deepEqual(rows[0], ["Section", "Measure", "Value"]);
  assert.ok(rows.every((row) => row.length === 3));
});
