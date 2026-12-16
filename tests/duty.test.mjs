import test from "node:test";
import assert from "node:assert/strict";
import { wallClock, shiftWindow, dutyStatus, bookOnProblem, localDate } from "../src/domain/duty.ts";

const at = (iso) => Date.parse(iso);
test("UK wall clock follows GMT and BST", () => {
  assert.equal(wallClock("2026-12-16", "07:00"), at("2026-12-16T07:00:00Z"));
  assert.equal(wallClock("2026-07-16", "07:00"), at("2026-07-16T06:00:00Z"));
  assert.equal(localDate(at("2026-07-16T23:30:00Z")), "2026-07-17");
});
test("night shifts end the next day", () => {
  const w = shiftWindow({ date: "2026-12-16", start: "19:00", end: "07:00" });
  assert.equal(w.end - w.start, 12 * 3_600_000);
});
const shift = { date: "2026-12-16", start: "07:00", end: "19:00", employeeId: "e1" };
test("before the start the shift is upcoming", () => assert.equal(dutyStatus(shift, at("2026-12-16T06:30:00Z")).state, "upcoming"));
test("not booked on after the start is late, and alerts after 15 minutes", () => {
  const ten = dutyStatus(shift, at("2026-12-16T07:10:00Z"));
  assert.equal(ten.state, "late"); assert.equal(ten.lateMinutes, 10); assert.equal(ten.alert, false);
  assert.equal(dutyStatus(shift, at("2026-12-16T07:16:00Z")).alert, true);
});
test("never booked on by the end is missed", () => assert.equal(dutyStatus(shift, at("2026-12-16T19:01:00Z")).state, "missed"));
test("unfilled shifts say so", () => assert.equal(dutyStatus({ ...shift, employeeId: null }, at("2026-12-16T08:00:00Z")).state, "unfilled"));
test("check calls fall due from the last call", () => {
  const on = { ...shift, checkCallMinutes: 60, attendance: { clockIn: "2026-12-16T06:55:00Z", checkCalls: [{ at: "2026-12-16T08:00:00Z" }] } };
  const fine = dutyStatus(on, at("2026-12-16T08:30:00Z"));
  assert.equal(fine.state, "on"); assert.equal(fine.dueAt, at("2026-12-16T09:00:00Z"));
  const late = dutyStatus(on, at("2026-12-16T09:20:00Z"));
  assert.equal(late.state, "check-late"); assert.equal(late.lateMinutes, 20); assert.equal(late.alert, true);
});
test("no check calls means simply on duty, and booking off ends it", () => {
  assert.equal(dutyStatus({ ...shift, attendance: { clockIn: "2026-12-16T07:00:00Z" } }, at("2026-12-16T12:00:00Z")).state, "on");
  assert.equal(dutyStatus({ ...shift, attendance: { clockIn: "2026-12-16T07:00:00Z", clockOut: "2026-12-16T19:00:00Z" } }, at("2026-12-16T19:05:00Z")).state, "off");
});
test("book-on window", () => {
  assert.match(bookOnProblem(shift, at("2026-12-16T05:30:00Z")), /60 minutes/);
  assert.equal(bookOnProblem(shift, at("2026-12-16T06:15:00Z")), null);
  assert.match(bookOnProblem(shift, at("2026-12-16T19:00:00Z")), /finished/);
});
