import test from "node:test";
import assert from "node:assert/strict";
import { absenceDays, absenceBlockers, absenceIndicators, certificationNeeded } from "../src/domain/absence.ts";

const asOf = "2026-12-17";
const sick = (startDate, endDate) => ({ type: "Sickness", startDate, endDate });

test("days count both ends and an open absence runs to today", () => {
  assert.equal(absenceDays({ startDate: "2026-12-10", endDate: "2026-12-10" }, asOf), 1);
  assert.equal(absenceDays({ startDate: "2026-12-10", endDate: null }, asOf), 8);
  assert.equal(absenceDays({ startDate: "bad", endDate: null }, asOf), 0);
});
test("self-certification covers seven days, a fit note is needed from the eighth", () => {
  assert.equal(certificationNeeded(7), "self-certification"); assert.equal(certificationNeeded(8), "fit-note");
});
test("a sickness absence cannot be certified without the right paperwork", () => {
  const base = { startDate: "2026-12-01", endDate: "2026-12-03" };
  assert.equal(absenceBlockers("Sickness", base, "certified", asOf).length, 1);
  assert.equal(absenceBlockers("Sickness", { ...base, selfCert: true }, "certified", asOf).length, 0);
  const long = { startDate: "2026-12-01", endDate: "2026-12-10", selfCert: true };
  assert.match(absenceBlockers("Sickness", long, "certified", asOf)[0], /fit note/);
  assert.equal(absenceBlockers("Sickness", { ...long, fitNote: true }, "certified", asOf).length, 0);
  assert.equal(absenceBlockers("Lateness", base, "certified", asOf).length, 0);
});
test("closing needs a return date after the start and interview notes", () => {
  const data = { startDate: "2026-12-01", endDate: "2026-12-03", selfCert: true };
  assert.equal(absenceBlockers("Sickness", data, "closed", asOf).length, 2);
  assert.equal(absenceBlockers("Sickness", { ...data, returnDate: "2026-12-04", returnNotes: "  " }, "closed", asOf).length, 1);
  assert.equal(absenceBlockers("Sickness", { ...data, returnDate: "2026-11-30", returnNotes: "Discussed" }, "closed", asOf).length, 1);
  assert.equal(absenceBlockers("Sickness", { ...data, returnDate: "2026-12-04", returnNotes: "Discussed" }, "closed", asOf).length, 0);
});
test("Bradford factor is spells squared times days over 52 weeks", () => {
  const r = absenceIndicators([sick("2026-10-01", "2026-10-02"), sick("2026-11-01", "2026-11-03"), sick("2025-01-01", "2025-01-30")], asOf);
  assert.equal(r.bradford.spells, 2); assert.equal(r.bradford.days, 5); assert.equal(r.bradford.score, 20); assert.equal(r.bradford.band, null);
  const many = absenceIndicators(Array.from({ length: 5 }, (_, i) => sick(`2026-${String(i + 7).padStart(2, "0")}-01`, `2026-${String(i + 7).padStart(2, "0")}-02`)), asOf);
  assert.equal(many.bradford.score, 250); assert.equal(many.bradford.band, "High");
  assert.equal(many.sicknessEpisodes6Months, 5);
  assert.ok(many.flags.some((f) => /last 6 months/.test(f)));
});
test("other absence types do not feed the sickness indicators", () => {
  const r = absenceIndicators([{ type: "Lateness", startDate: "2026-12-01", endDate: "2026-12-01" }], asOf);
  assert.equal(r.bradford.score, 0); assert.deepEqual(r.flags, []);
});
test("long-term sickness is flagged once the current absence reaches 28 days", () => {
  assert.equal(absenceIndicators([sick("2026-11-20", null)], asOf).longTerm.current, true);
  assert.equal(absenceIndicators([sick("2026-12-10", null)], asOf).longTerm.current, false);
  assert.equal(absenceIndicators([sick("2026-10-01", "2026-11-15")], asOf).longTerm.current, false);
});
