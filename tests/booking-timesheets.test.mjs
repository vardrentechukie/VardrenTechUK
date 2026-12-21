import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { workedMinutes } from "../src/domain/attendance.ts";
const migration = readFileSync("supabase/migrations/20261221030000_attendance_timesheets.sql", "utf8");
const field = readFileSync("src/server/field-ops.ts", "utf8");
const home = readFileSync("src/components/officer/home.tsx", "utf8");
test("overnight booking hours are net of the officer's unpaid break", () => {
  assert.equal(workedMinutes({ clockIn: "2026-12-20T19:00:00Z", clockOut: "2026-12-21T07:00:00Z", breakMinutes: 60 }), 660);
});
test("auto-submission is bound to completed attendance and a unique source", () => {
  assert.match(migration, /create unique index[\s\S]*sourceAttendanceId/i);
  assert.match(migration, /old.status = 'clocked-in' and new.status = 'completed'/);
  assert.match(migration, /'submitted', 'standard'/);
  assert.match(migration, /suite_record_history/);
  assert.match(field, /automaticTimesheet: true/);
  assert.match(field, /sourceAttendanceIds.includes\(entry.id\)/);
});
test("PWA booking off collects break minutes instead of silently assuming zero", () => {
  assert.match(home, /Unpaid break \(minutes\)/);
  assert.match(home, /breakMinutes: rest/);
  assert.match(home, /Awaiting approval/);
});
