import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { fakeDb } from "../support/fake-db.mjs";
import { formatHours, formatPence, toMinutes, toPence } from "../../src/domain/payroll-math.ts";

/** The payroll export must include every approved record however many there are, add up exactly, and refuse bad data. */
const { suiteAction } = await import("../../src/server/suite.ts");
const { roles } = await import("../../src/config/roles.ts");
const { adminSettingsSchema } = await import("../../src/domain/admin.ts");

const A = randomUUID(), B = randomUUID(), user = randomUUID(), period = randomUUID();
const row = (org, collection, status, employee, data, reference) => ({ id: randomUUID(), organization_id: org, collection, reference, status, version: 1, employee_id: employee, site_id: null, data });
const person = (org, n, last = "Person") => ({ id: randomUUID(), organization_id: org, user_id: null, employee_number: `E${n}`, first_name: "Test", last_name: `${last}${n}` });

function setup(extra = [], employees = []) {
  const people = Array.from({ length: 1200 }, (_, n) => person(A, n)).concat(employees);
  const sheets = people.slice(0, 1200).map((p, n) => row(A, "timesheets", "approved", p.id, { periodStart: "2026-12-01", periodEnd: "2026-12-07", hours: 7.5, overtimeHours: n === 0 ? 0.1 : 0 }, `TS-${n}`));
  const db = fakeDb({
    employees: people, organizations: [{ id: A, name: "A", slug: "a" }, { id: B, name: "B", slug: "b" }],
    suite_records: [
      row(A, "pay-periods", "approved", null, { name: "Dec", start: "2026-12-01", end: "2026-12-31" }, "PAY-1"), ...sheets, ...extra,
      row(B, "timesheets", "approved", randomUUID(), { periodStart: "2026-12-01", periodEnd: "2026-12-07", hours: 99, overtimeHours: 0 }, "OTHER-COMPANY"),
    ],
    audit_events: [], suite_record_history: [], organization_settings: [], tenant_entitlements: [], organization_profiles: [],
  });
  const periodRow = db.store.tables.suite_records[0]; periodRow.id = period;
  // Like the hosted Data API, a query with no range returns at most 1000 rows.
  const capped = { ...db, from: (table) => { const q = db.from(table); const run = q.run.bind(q); q.run = () => { const r = run(); if (Array.isArray(r.data) && q.max === undefined) r.data = r.data.slice(0, 1000); return r; }; return q; } };
  globalThis.__vardrenTestDb = capped;
  const capabilities = [...new Set(roles.flatMap((r) => r.caps))];
  const ctx = { db: capped, user: { id: user, name: "Admin", email: "a@example.invalid" }, organization: { id: A, name: "A", slug: "a" }, officer: { id: user, name: "Admin", collarNumber: "", siaLicence: "", organisationId: A, role: "admin", capabilities, roleId: "org-admin", qualifications: [] }, support: null, sites: [], capabilities, settings: adminSettingsSchema.parse({}), roleId: "org-admin", sessionId: randomUUID() };
  return { db: capped, ctx, people };
}
const lines = (result) => result.csv.trim().split("\r\n");

test("money and hours are added up as whole units", () => {
  assert.equal(toPence(19.99, "x") * 3, 5997); assert.equal(formatPence(5997), "59.97"); assert.equal(formatPence(5), "0.05");
  assert.equal(toMinutes(0.1, "x") + toMinutes(0.2, "x"), 18); assert.equal(formatHours(18), "0.30");
  assert.equal(formatHours(440), "7.33"); assert.equal(formatHours(59), "0.98");
  for (const bad of ["abc", -1, Number.NaN, Infinity, {}, "1e3"]) assert.throws(() => toPence(bad, "amount"), /not a valid amount/);
  assert.equal(toPence(undefined, "x"), 0);
});

test("more than 1000 approved timesheets are all exported, and nothing from another company", async () => {
  const { ctx, people } = setup();
  const result = await suiteAction(ctx, "payroll.export", { periodId: period });
  assert.equal(result.rows, 1200);
  assert.equal(lines(result).length, 1201);
  assert.ok(lines(result).some((line) => line.startsWith(`"${people[1199].employee_number}"`)));
  assert.ok(!result.csv.includes("99.00"));
  assert.ok(lines(result).includes('"E0","Test Person0",7.40,0.10,0.00'));
});

test("expenses add up exactly and spreadsheet formulas in names are neutralised", async () => {
  const evil = { ...person(A, 5000), first_name: "=cmd" };
  const { ctx } = setup([], [evil]);
  const expenses = [19.99, 19.99, 19.99].map((amount, n) => row(A, "expenses", "approved", evil.id, { date: "2026-12-10", amount }, `EXP-${n}`));
  globalThis.__vardrenTestDb.store.tables.suite_records.push(...expenses);
  const result = await suiteAction(ctx, "payroll.export", { periodId: period });
  const mine = lines(result).find((line) => line.includes("E5000"));
  assert.match(mine, /,0\.00,0\.00,59\.97$/);
  assert.ok(mine.includes(`"'=cmd `), mine);
});

test("bad amounts stop the export instead of being counted as zero", async () => {
  for (const data of [{ hours: "abc" }, { hours: 5, overtimeHours: 6 }, { hours: -2 }]) {
    const { ctx, people } = setup([row(A, "timesheets", "approved", null, { periodStart: "2026-12-01", periodEnd: "2026-12-07", ...data }, "TS-BAD")]);
    globalThis.__vardrenTestDb.store.tables.suite_records.at(-2).employee_id = people[3].id;
    await assert.rejects(() => suiteAction(ctx, "payroll.export", { periodId: period }), (error) => error.status === 409 && /TS-BAD/.test(error.message));
  }
});
