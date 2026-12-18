import test from "node:test";
import assert from "node:assert/strict";
import { REJECTION_REASONS, rejectionBlockers, scorecardBlockers, offerSendBlockers, hireDetails } from "../src/domain/recruitment.ts";

test("not progressing someone needs a reason from the list", () => {
  assert.deepEqual(rejectionBlockers({}), ["a reason from the list"]);
  assert.deepEqual(rejectionBlockers({ rejectionReason: "Gut feeling" }), ["a reason from the list"]);
  assert.deepEqual(rejectionBlockers({ rejectionReason: REJECTION_REASONS[0] }), []);
});
test("the reasons are job-related and contain nothing about the person's characteristics", () => {
  assert.ok(REJECTION_REASONS.every((r) => !/age|sex|gender|race|religion|disab|pregnan|marital|sexual|nation/i.test(r.replace("Does not meet the essential", ""))));
});
test("a scorecard needs all four scores, an overall view and the interviewers", () => {
  assert.equal(scorecardBlockers({}).length, 6);
  assert.equal(scorecardBlockers({ experience: "3", communication: "4", judgement: "2", fit: "5", total: "Hire", interviewers: "A. Smith" }).length, 0);
  assert.equal(scorecardBlockers({ experience: "6", communication: "4", judgement: "2", fit: "5", total: "Hire", interviewers: "x" }).length, 1);
  assert.equal(scorecardBlockers({ experience: "2.5", communication: "4", judgement: "2", fit: "5", total: "Hire", interviewers: "x" }).length, 1);
});
test("an offer cannot be sent incomplete or without conditions", () => {
  assert.equal(offerSendBlockers({}).length, 4);
  assert.deepEqual(offerSendBlockers({ jobTitle: "Door Supervisor", pay: "£14.20 per hour", startDate: "2027-01-11", conditions: "Subject to right to work, BS 7858 screening and a valid SIA licence" }), []);
  assert.deepEqual(offerSendBlockers({ jobTitle: "x", pay: "x", startDate: "soon", conditions: "x" }), ["the proposed start date"]);
});
test("a hire carries details over from the offer and vacancy", () => {
  assert.deepEqual(hireDetails({ jobTitle: " Door Supervisor ", startDate: "2027-01-11" }, { department: "Night economy", employmentType: "Part-time", title: "Door Supervisor (nights)" }), { jobTitle: "Door Supervisor", startDate: "2027-01-11", department: "Night economy", employmentType: "part-time" });
  assert.deepEqual(hireDetails(null, { title: "Guard" }), { jobTitle: "Guard", startDate: null, department: null, employmentType: "permanent" });
  assert.deepEqual(hireDetails(null, null), { jobTitle: null, startDate: null, department: null, employmentType: "permanent" });
});
