import test from "node:test";
import assert from "node:assert/strict";
import { onboardingPlan, planStepNames } from "../src/domain/onboarding-plan.ts";
import { probationState } from "../src/domain/probation.ts";

test("plan dates count from the start date", () => {
  const plan = onboardingPlan("2027-01-11");
  const by = Object.fromEntries(plan.map((s) => [s.step, s.dueDate]));
  assert.equal(by["Right to work"], "2027-01-04"); assert.equal(by["Induction"], "2027-01-11"); assert.equal(by["30-day check-in"], "2027-02-10"); assert.equal(by["90-day check-in"], "2027-04-11");
});
test("without a start date the steps have no due dates", () => { assert.ok(onboardingPlan(null).every((s) => s.dueDate === null)); assert.ok(onboardingPlan("nonsense").every((s) => s.dueDate === null)); });
test("only the pre-deployment checks are mandatory and activation is last of them", () => {
  const plan = onboardingPlan("2027-01-11");
  assert.deepEqual(plan.filter((s) => s.mandatory).map((s) => s.step), ["Personal information", "Right to work", "Vetting", "Licensing", "Employment contract", "Payroll information", "Induction", "Activation"]);
  assert.ok(plan.filter((s) => /check-in|Buddy|First-week|Equipment/.test(s.step)).every((s) => !s.mandatory));
  assert.deepEqual(plan.map((s) => s.order), plan.map((_, i) => i + 1)); assert.equal(planStepNames.length, plan.length);
});
test("probation state", () => {
  assert.deepEqual(probationState("2027-01-10", "2026-12-17", false), { state: "due-soon", daysLeft: 24 });
  assert.equal(probationState("2027-06-01", "2026-12-17", false).state, "upcoming");
  assert.equal(probationState("2026-12-01", "2026-12-17", false).state, "overdue");
  assert.equal(probationState("2026-12-01", "2026-12-17", true).state, "reviewed");
  assert.throws(() => probationState("x", "2026-12-17", false));
});
