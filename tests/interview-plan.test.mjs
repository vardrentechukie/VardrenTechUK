import test from "node:test";
import assert from "node:assert/strict";
import { validateQuestions, formatQuestions, planApprovalBlockers, COMPETENCIES } from "../src/domain/interview-plan.ts";

const q = (question, competency = COMPETENCIES[1], lookFor = "Clear, calm communication under pressure") => ({ competency, question, lookFor });
const good = [q("Tell us about a time you de-escalated a disagreement at work."), q("How would you handle a visitor who refuses to sign in?", COMPETENCIES[3]), q("What would you do if you saw a safety hazard on your patrol?", COMPETENCIES[5])];

test("a sound set of job-related questions is accepted and cleaned", () => {
  const r = validateQuestions([...good.slice(0, 2), q("  What would you do if   you saw a safety hazard on your patrol?  ", COMPETENCIES[5])]);
  assert.equal(r.ok, true); assert.equal(r.questions[2].question, "What would you do if you saw a safety hazard on your patrol?");
});
test("too few or too many questions are refused", () => {
  assert.equal(validateQuestions(good.slice(0, 2)).ok, false);
  assert.equal(validateQuestions(Array.from({ length: 13 }, (_, i) => q(`Question number ${i} about the role and duties`))).ok, false);
  assert.equal(validateQuestions("nonsense").ok, false);
});
test("questions about personal characteristics are refused", () => {
  for (const bad of ["Are you planning to have children soon?", "How old are you?", "What religion do you practise?", "Do you have any health conditions?", "Where are you really from?", "Are you married?", "Do you have a criminal record?"]) {
    const r = validateQuestions([...good.slice(0, 2), q(bad)]);
    assert.equal(r.ok, false, bad);
  }
});
test("an unknown competency, a missing look-for and a repeat are all refused", () => {
  assert.equal(validateQuestions([...good.slice(0, 2), q("Describe your approach to lone working at night.", "Charisma")]).ok, false);
  assert.equal(validateQuestions([...good.slice(0, 2), q("Describe your approach to lone working at night.", COMPETENCIES[5], "")]).ok, false);
  assert.equal(validateQuestions([...good, good[0]]).ok, false);
});
test("a plan cannot be approved without questions and the reviewer's confirmation", () => {
  assert.equal(planApprovalBlockers({}).length, 2);
  const text = formatQuestions(good);
  assert.equal(planApprovalBlockers({ questions: text }).length, 1);
  assert.deepEqual(planApprovalBlockers({ questions: text, reviewConfirmed: true }), []);
  assert.match(text, /^1\. \[Communication\]/);
});
