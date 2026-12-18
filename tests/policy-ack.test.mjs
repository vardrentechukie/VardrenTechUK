import test from "node:test";
import assert from "node:assert/strict";
import { policyCoverage, acknowledges } from "../src/domain/policy-ack.ts";

const policy = { id: "p1", reference: "POL-1", title: "Lone Working", version: "2" };
const people = [{ id: "a", name: "A", number: "E1" }, { id: "b", name: "B", number: "E2" }, { id: "c", name: "C", number: "E3" }];

test("only the current version counts", () => {
  assert.equal(acknowledges({ employeeId: "a", policyReference: "POL-1", version: "1" }, policy), false);
  assert.equal(acknowledges({ employeeId: "a", policyReference: "POL-1", version: "2" }, policy), true);
  assert.equal(acknowledges({ employeeId: "a", policyReference: "POL-9", version: "2" }, policy), false);
});
test("older records without a reference match on title and version", () => {
  assert.equal(acknowledges({ employeeId: "a", policy: " lone working ", version: "2" }, policy), true);
  assert.equal(acknowledges({ employeeId: "a", policy: "Fire", version: "2" }, policy), false);
});
test("coverage lists who is outstanding and ignores acknowledgements by people outside the group", () => {
  const r = policyCoverage(policy, people, [{ employeeId: "a", policyReference: "POL-1", version: "2" }, { employeeId: "zz", policyReference: "POL-1", version: "2" }]);
  assert.equal(r.required, 3); assert.equal(r.acknowledged, 1); assert.equal(r.percent, 33); assert.deepEqual(r.outstanding.map((p) => p.id), ["b", "c"]);
});
test("no one to acknowledge gives no percentage and the outstanding list is capped", () => {
  assert.equal(policyCoverage(policy, [], []).percent, null);
  const many = Array.from({ length: 5 }, (_, i) => ({ id: String(i), name: "x", number: "n" }));
  const r = policyCoverage(policy, many, [], 2); assert.equal(r.outstanding.length, 2); assert.equal(r.outstandingTotal, 5);
});
