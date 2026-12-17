import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { fakeDb } from "../support/fake-db.mjs";

/**
 * Database-level company isolation (ADR 0003), proven on a real Postgres with every migration applied.
 * Part 1 queries as vardren_app with no organisation filters at all: the database alone must keep the companies apart.
 * Part 2 runs the suite's real server actions through the company-scoped client, to show the client behaves like the
 * Data API the code was written for.
 * Needs TENANT_TEST_DATABASE_URL: a throwaway database with every migration applied (CI uses `supabase db start`). Never a hosted project.
 */
const url = process.env.TENANT_TEST_DATABASE_URL;
const skip = url ? false : "TENANT_TEST_DATABASE_URL is not set";
if (url && /nltzkjredsydkajckila|evvohjojhiskocopejhv|supabase\.co|pooler\.supabase/.test(url)) throw new Error("Refusing to run against a hosted database.");

const { tenantClient, tenantRunner, scopedDatabase } = await import("../../src/server/tenant-db.ts");

const A = randomUUID(), B = randomUUID(), userA = randomUUID(), userB = randomUUID(), siteA = randomUUID(), siteB = randomUUID(), empA = randomUUID(), empB = randomUUID();
const recA = randomUUID(), recB = randomUUID();
const MARK = "COMPANY-B-PRIVATE";
let pool;

test.before(async () => {
  if (!url) return;
  pool = new pg.Pool({ connectionString: url, max: 4 });
  const q = (sql, params) => pool.query(sql, params);
  await q("insert into public.app_users(id) values ($1),($2)", [userA, userB]);
  await q("insert into public.profiles(id, full_name) values ($1,'Admin A'),($2,$3)", [userA, userB, MARK]);
  await q("insert into public.organizations(id,name,slug,created_by) values ($1,'Company A',$2,$3),($4,$5,$6,$7)", [A, "a-" + A.slice(0, 8), userA, B, MARK, "b-" + B.slice(0, 8), userB]);
  await q("insert into public.organization_members(organization_id,user_id,role) values ($1,$2,'admin'),($3,$4,'admin')", [A, userA, B, userB]);
  await q("insert into public.sites(id,organization_id,name,code) values ($1,$2,'Site A','SA'),($3,$4,$5,'SB')", [siteA, A, siteB, B, MARK]);
  await q("insert into public.employees(id,organization_id,employee_number,first_name,last_name,status,user_id) values ($1,$2,'A1','Alpha','Alpha','active',$3),($4,$5,'B1','Bravo',$6,'active',$7)", [empA, A, userA, empB, B, MARK, userB]);
  await q("insert into public.employee_private(organization_id,employee_id,data) values ($1,$2,'{\"ni\":\"A\"}'),($3,$4,$5)", [A, empA, B, empB, JSON.stringify({ ni: MARK })]);
  await q("insert into public.suite_records(id,organization_id,collection,reference,status,data,employee_id) values ($1,$2,'leave-requests','LVE-1','requested','{\"title\":\"company-a\"}',$3),($4,$5,'leave-requests','LVE-1','requested',$6,$7)", [recA, A, empA, recB, B, JSON.stringify({ title: MARK }), empB]);
});
test.after(async () => {
  if (!pool) return;
  // audit_events is append-only: its rows go with the company when the organisation row is deleted below.
  for (const org of [A, B]) {
    await pool.query("delete from public.suite_records where organization_id=$1", [org]);
    await pool.query("delete from public.suite_counters where organization_id=$1", [org]);
    await pool.query("delete from public.employee_private where organization_id=$1", [org]);
    await pool.query("delete from public.employees where organization_id=$1", [org]);
    await pool.query("delete from public.sites where organization_id=$1", [org]);
    await pool.query("delete from public.organization_members where organization_id=$1", [org]);
    await pool.query("delete from public.organizations where id=$1", [org]);
  }
  await pool.query("delete from public.profiles where id = any($1)", [[userA, userB]]);
  await pool.query("delete from public.app_users where id = any($1)", [[userA, userB]]);
  await pool.end();
});

const asA = () => tenantClient(tenantRunner(pool, A));
const leaks = (value) => JSON.stringify(value ?? null).includes(MARK);

test("with no organisation filter in the query, company A still only sees its own rows", { skip }, async () => {
  for (const table of ["suite_records", "employees", "employee_private"]) {
    const { data, error } = await asA().from(table).select("*");
    assert.equal(error, null, `${table}: ${error?.message}`);
    assert.ok(data.length >= 1, `${table}: company A's own row is visible`);
    assert.ok(data.every((row) => row.organization_id === A), `${table}: only company A rows`);
    assert.ok(!leaks(data), `${table}: no company B data`);
  }
  const { count } = await asA().from("suite_records").select("id", { count: "exact", head: true });
  assert.equal(count, 1);
});

test("company A cannot change, delete or create company B's rows even by id", { skip }, async () => {
  const before = (await pool.query("select to_jsonb(t) as r from public.suite_records t where id=$1", [recB])).rows[0].r;
  const updated = await asA().from("suite_records").update({ data: { title: "changed by A" } }).eq("id", recB).select("id");
  assert.deepEqual(updated.data, []);
  const deleted = await asA().from("employees").delete().eq("id", empB).select("id");
  assert.deepEqual(deleted.data, []);
  const inserted = await asA().from("suite_records").insert({ organization_id: B, collection: "leave-requests", reference: "LVE-X", status: "requested", data: {} }).select("id").single();
  assert.ok(inserted.error, "inserting a row for company B is refused");
  assert.match(inserted.error.message, /row-level security/);
  const moved = await asA().from("suite_records").update({ organization_id: B }).eq("id", recA).select("id");
  assert.ok(moved.error, "moving company A's row to company B is refused");
  const reference = await asA().rpc("suite_next_reference", { p_organization_id: B, p_collection: "leave-requests", p_prefix: "LVE" });
  assert.ok(reference.error, "company A cannot use company B's reference counter");
  const after = (await pool.query("select to_jsonb(t) as r from public.suite_records t where id=$1", [recB])).rows[0].r;
  assert.deepEqual(after, before, "company B's record is unchanged");
  assert.equal((await pool.query("select count(*)::int as n from public.employees where id=$1", [empB])).rows[0].n, 1, "company B's employee still exists");
});

test("a connection with no company set sees nothing", { skip }, async () => {
  const client = await pool.connect();
  try {
    await client.query("begin; set local role vardren_app");
    const { rows } = await client.query("select count(*)::int as n from public.suite_records");
    assert.equal(rows[0].n, 0);
  } finally { await client.query("rollback"); client.release(); }
});

test("the suite's server actions work through the company-scoped client and never see company B", { skip }, async () => {
  const { suiteAction } = await import("../../src/server/suite.ts");
  const { roles } = await import("../../src/config/roles.ts");
  const { adminSettingsSchema } = await import("../../src/domain/admin.ts");
  // Tables outside the suite group come from an in-memory stand-in; the suite tables are the real database as vardren_app.
  const others = fakeDb({ organization_settings: [], tenant_entitlements: [], organization_profiles: [], audit_events: [] });
  globalThis.__vardrenTestDb = others;
  const db = scopedDatabase(others, A, { groups: new Set(["suite"]), pool });
  const capabilities = [...new Set(roles.flatMap((role) => role.caps))];
  const ctx = { db, user: { id: userA, name: "Admin A" }, organization: { id: A, name: "Company A", slug: "company-a" }, officer: { id: userA, name: "Admin A", role: "admin", capabilities, roleId: "org-admin", qualifications: [] }, support: null, sites: [{ id: siteA, organization_id: A, name: "Site A" }], capabilities, settings: adminSettingsSchema.parse({}), roleId: "org-admin", sessionId: randomUUID() };

  const list = await suiteAction(ctx, "suite.list", { collection: "leave-requests" });
  assert.ok(JSON.stringify(list).includes("company-a") && !leaks(list), "list shows company A's leave only");
  const people = await suiteAction(ctx, "employees.list", {});
  assert.ok(JSON.stringify(people).includes("Alpha") && !leaks(people));
  await assert.rejects(suiteAction(ctx, "suite.get", { id: recB }), /Not found/);

  const created = await suiteAction(ctx, "suite.create", { collection: "hr-requests", data: { category: "Pay", subject: "Payslip query", detail: "Please check December" }, employeeId: empA });
  assert.ok(created?.id, "a record is created");
  const row = (await pool.query("select organization_id, reference, version from public.suite_records where id=$1", [created.id])).rows[0];
  assert.equal(row.organization_id, A);
  assert.match(row.reference, /^[A-Z]+-0000\d$/, "reference came from company A's own counter");
  const history = (await pool.query("select count(*)::int as n from public.suite_record_history where record_id=$1", [created.id])).rows[0].n;
  assert.ok(history >= 1, "history is written");
  const got = await suiteAction(ctx, "suite.get", { id: created.id });
  assert.ok(JSON.stringify(got).includes("Payslip query"));
  const changed = await suiteAction(ctx, "suite.update", { id: created.id, version: row.version, data: { category: "Pay", subject: "Payslip query (updated)", detail: "Please check December" } });
  assert.ok(JSON.stringify(changed).includes("(updated)"));
  const search = await suiteAction(ctx, "suite.search", { q: "Bravo" });
  assert.ok(!leaks(search));
});
