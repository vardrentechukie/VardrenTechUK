import test from "node:test";
import assert from "node:assert/strict";
import { auditQuery, auditRange, likeTerm } from "../src/domain/platform/audit-query.ts";
import { normaliseEntitlements, sellableModules, grantedModules } from "../src/domain/platform/entitlements.ts";

test("audit filters reject bad dates, reversed ranges and oversized text", () => {
  assert.equal(auditQuery.safeParse({ from: "2026-13-40" }).success, false);
  assert.equal(auditQuery.safeParse({ from: "2026-12-20", to: "2026-12-19" }).success, false);
  assert.equal(auditQuery.safeParse({ actor: "x".repeat(121) }).success, false);
  assert.equal(auditQuery.safeParse({ organizationId: "not-a-uuid" }).success, false);
  assert.equal(auditQuery.parse({}).page, 1);
});
test("the audit end date is inclusive of the whole day", () => {
  assert.deepEqual(auditRange({ from: "2026-12-19", to: "2026-12-19" }), { start: "2026-12-19T00:00:00.000Z", end: "2026-12-20T00:00:00.000Z" });
  assert.deepEqual(auditRange({}), { start: null, end: null });
});
test("search text cannot act as a wildcard or break a filter", () => {
  assert.equal(likeTerm("50%_off"), "50\\%\\_off");
  assert.equal(likeTerm("a,b)(c"), "a b  c");
});
test("module entitlements refuse unknown modules and an empty list", () => {
  assert.equal(normaliseEntitlements(["not-a-module"]).ok, false);
  assert.equal(normaliseEntitlements([]).ok, false);
  assert.equal(normaliseEntitlements(["workplace"]).ok, false, "my work comes with every plan and is not sold separately");
});
test("a list naming every sellable module is stored as null, a partial list is kept", () => {
  const all = sellableModules.map((entry) => entry.id);
  assert.deepEqual(normaliseEntitlements(all), { ok: true, apps: null });
  const partial = normaliseEntitlements([all[0], all[0]]);
  assert.deepEqual(partial, { ok: true, apps: [all[0]] });
  assert.deepEqual(grantedModules(null), all);
  assert.deepEqual(grantedModules([all[0]]), [all[0]]);
});
