import test from "node:test";
import assert from "node:assert/strict";
import { applyOrgOverride, poundsToMicros, formatMicros } from "../src/domain/theo/org-limits.ts";

const base = { messagesPerUserPerHour: 40, tokensPerUserPerDay: 300000, tokensPerOrgPerDay: 2000000, costMicrosPerOrgPerDay: 0, maxInputChars: 4000, maxToolRounds: 5, maxOutputTokens: 2048, inputMicrosPerMillionTokens: 0, outputMicrosPerMillionTokens: 0 };
test("a company limit can tighten the server limit but never raise it", () => {
  assert.equal(applyOrgOverride(base, { tokensPerDay: 500000, costMicrosPerDay: null }).tokensPerOrgPerDay, 500000);
  assert.equal(applyOrgOverride(base, { tokensPerDay: 9000000, costMicrosPerDay: null }).tokensPerOrgPerDay, 2000000);
  assert.equal(applyOrgOverride(base, null), base);
  assert.equal(applyOrgOverride(base, { tokensPerDay: null, costMicrosPerDay: null }).tokensPerOrgPerDay, 2000000);
});
test("a company cost cap applies on its own when the server has none, and the lower of the two otherwise", () => {
  assert.equal(applyOrgOverride(base, { tokensPerDay: null, costMicrosPerDay: 5_000_000 }).costMicrosPerOrgPerDay, 5_000_000);
  const capped = { ...base, costMicrosPerOrgPerDay: 3_000_000 };
  assert.equal(applyOrgOverride(capped, { tokensPerDay: null, costMicrosPerDay: 5_000_000 }).costMicrosPerOrgPerDay, 3_000_000);
  assert.equal(applyOrgOverride(capped, { tokensPerDay: null, costMicrosPerDay: 1_000_000 }).costMicrosPerOrgPerDay, 1_000_000);
});
test("pounds are parsed exactly and bad input is refused", () => {
  assert.equal(poundsToMicros("12"), 12_000_000);
  assert.equal(poundsToMicros("£12.5"), 12_500_000);
  assert.equal(poundsToMicros("0.07"), 70_000);
  assert.equal(poundsToMicros("1e3"), null);
  assert.equal(poundsToMicros("-4"), null);
  assert.equal(poundsToMicros("12.345"), null);
  assert.equal(poundsToMicros(""), null);
});
test("spend is shown rounded up to the penny", () => {
  assert.equal(formatMicros(0), "£0.00");
  assert.equal(formatMicros(1), "£0.01");
  assert.equal(formatMicros(12_500_000), "£12.50");
  assert.equal(formatMicros(1_234_567_000), "£1,234.57");
});
