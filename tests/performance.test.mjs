import test from "node:test";
import assert from "node:assert/strict";
import { reviewBlockers, distribution, byDepartment, isReleased, isOpen } from "../src/domain/performance.ts";

test("a review cannot be completed without rating, assessment and actions", () => {
  assert.equal(reviewBlockers("Annual appraisal", {}, "completed").length, 3);
  assert.equal(reviewBlockers("Annual appraisal", { rating: "Not rated", managerAssessment: "x", actions: "y" }, "completed").length, 1);
  assert.equal(reviewBlockers("Annual appraisal", { rating: "Meets", managerAssessment: "x", actions: "y" }, "completed").length, 0);
});
test("a one-to-one needs no rating and an improvement plan needs objectives", () => {
  assert.deepEqual(reviewBlockers("One-to-one", { managerAssessment: "x", actions: "y" }, "completed"), []);
  assert.deepEqual(reviewBlockers("Performance improvement plan", { rating: "Partly meets", managerAssessment: "x", actions: "y" }, "completed"), ["the objectives to be met"]);
});
test("sign-off needs the date it was discussed", () => {
  assert.equal(reviewBlockers("Annual appraisal", {}, "signed-off").length, 1);
  assert.equal(reviewBlockers("Annual appraisal", { discussedOn: "2026-12-01" }, "signed-off").length, 0);
  assert.equal(reviewBlockers("Annual appraisal", { discussedOn: "soon" }, "signed-off").length, 1);
});
test("manager content is released only when completed", () => {
  assert.equal(isReleased("in-progress"), false); assert.equal(isReleased("completed"), true); assert.equal(isOpen("scheduled"), true); assert.equal(isOpen("completed"), false);
});
test("distribution counts completed reviews only and flags small groups", () => {
  const r = (rating, status = "completed", department = "Ops") => ({ rating, status, department });
  const d = distribution([r("Meets"), r("Meets"), r("Exceeds"), r("Does not meet"), r("Meets"), r("Meets", "in-progress")]);
  assert.equal(d.total, 6); assert.equal(d.rated, 5); assert.equal(d.notYetComplete, 1); assert.equal(d.smallGroup, false);
  assert.deepEqual(d.counts.find((c) => c.rating === "Meets"), { rating: "Meets", count: 3 });
  const small = distribution([r("Meets"), r("Exceeds")]);
  assert.equal(small.smallGroup, true); assert.deepEqual(small.counts, []); assert.equal(small.rated, 2);
});
test("departments are grouped and unassigned people are labelled", () => {
  const g = byDepartment([{ department: "Ops", rating: "Meets", status: "completed" }, { department: null, rating: "Meets", status: "completed" }, { department: "Ops", rating: "Exceeds", status: "completed" }]);
  assert.deepEqual(g.map((x) => x.department), ["Ops", "No department"]);
});
