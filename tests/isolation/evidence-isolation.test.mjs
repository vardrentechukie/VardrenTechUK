import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { fakeDb } from "../support/fake-db.mjs";

/**
 * Database-level company isolation for the evidence group (ADR 0003), on a real Postgres with every migration applied.
 * Queries run as vardren_app with no organisation filters: the database alone must keep the companies apart.
 * Needs TENANT_TEST_DATABASE_URL (a throwaway database). Never a hosted project.
 */
const url = process.env.TENANT_TEST_DATABASE_URL;
const skip = url ? false : "TENANT_TEST_DATABASE_URL is not set";
if (url && /nltzkjredsydkajckila|evvohjojhiskocopejhv|supabase\.co|pooler\.supabase/.test(url)) throw new Error("Refusing to run against a hosted database.");

const { tenantClient, tenantRunner, scopedDatabase } = await import("../../src/server/tenant-db.ts");

const A = randomUUID(), B = randomUUID(), userA = randomUUID(), userB = randomUUID(), siteA = randomUUID(), siteB = randomUUID();
const evA = randomUUID(), evB = randomUUID();
const MARK = "COMPANY-B-PRIVATE";
let pool;

test.before(async () => {
  if (!url) return;
  pool = new pg.Pool({ connectionString: url, max: 4 });
  const q = (sql, params) => pool.query(sql, params);
  await q("insert into public.app_users(id) values ($1),($2)", [userA, userB]);
  await q("insert into public.profiles(id,full_name) values ($1,'Admin A'),($2,'Admin B')", [userA, userB]);
  await q("insert into public.organizations(id,name,slug,created_by) values ($1,'Company A',$2,$3),($4,'Company B',$5,$6)", [A, "ea-" + A.slice(0, 8), userA, B, "eb-" + B.slice(0, 8), userB]);
  await q("insert into public.organization_members(organization_id,user_id,role) values ($1,$2,'admin'),($3,$4,'admin')", [A, userA, B, userB]);
  await q("insert into public.sites(id,organization_id,name,code) values ($1,$2,'Site A','SA'),($3,$4,'Site B','SB')", [siteA, A, siteB, B]);
  await q("insert into public.evidence_items(id,organization_id,site_id,reference,owner_id,title,kind) values ($1,$2,$3,'EV-A','" + userA + "','Company A item','photo'),($4,$5,$6,'EV-B','" + userB + "',$7,'photo')", [evA, A, siteA, evB, B, siteB, MARK]);
  await q("insert into public.evidence_custody_events(organization_id,evidence_id,actor_id,action) values ($1,$2,$3,'Stored'),($4,$5,$6,$7)", [A, evA, userA, B, evB, userB, MARK]);
});
test.after(async () => {
  if (!pool) return;
  // Custody and audit rows are append-only where that migration is applied; they go with the company row.
  for (const org of [A, B]) await pool.query("delete from public.organizations where id=$1", [org]).catch(() => undefined);
  await pool.query("delete from public.profiles where id = any($1)", [[userA, userB]]).catch(() => undefined);
  await pool.query("delete from public.app_users where id = any($1)", [[userA, userB]]).catch(() => undefined);
  await pool.end();
});

const asA = () => tenantClient(tenantRunner(pool, A));
const leaks = (value) => JSON.stringify(value ?? null).includes(MARK) || JSON.stringify(value ?? null).includes(evB);

test("with no organisation filter, company A sees only its own evidence, custody events and members", { skip }, async () => {
  for (const table of ["evidence_items", "evidence_custody_events", "evidence_shares", "organization_members"]) {
    const { data, error } = await asA().from(table).select("*");
    assert.equal(error, null, `${table}: ${error?.message}`);
    assert.ok(data.every((row) => row.organization_id === A), `${table}: only company A rows`);
    assert.ok(!leaks(data), `${table}: no company B data`);
  }
  assert.equal((await asA().from("evidence_items").select("*")).data.length, 1);
});

test("company A cannot change or create company B's evidence, even by id", { skip }, async () => {
  const updated = await asA().from("evidence_items").update({ title: "changed by A" }).eq("id", evB).select("id");
  assert.deepEqual(updated.data, []);
  const moved = await asA().from("evidence_items").update({ organization_id: B }).eq("id", evA).select("id");
  assert.ok(moved.error, "moving company A's item to company B is refused");
  const planted = await asA().from("evidence_custody_events").insert({ organization_id: B, evidence_id: evB, actor_id: userB, action: "planted by A" }).select("id").single();
  assert.ok(planted.error, "writing company B's chain of custody is refused");
  const shared = await asA().from("evidence_shares").insert({ organization_id: B, evidence_id: evB, requested_by: userB, recipient: "x", police_force: "x", expires_at: new Date(Date.now() + 86_400_000).toISOString() }).select("id").single();
  assert.ok(shared.error, "creating a share for company B's evidence is refused");
  const row = (await pool.query("select title from public.evidence_items where id=$1", [evB])).rows[0];
  assert.equal(row.title, MARK, "company B's item is unchanged");
  assert.equal((await pool.query("select count(*)::int as n from public.evidence_custody_events where evidence_id=$1", [evB])).rows[0].n, 1, "company B's custody log is unchanged");
});

test("a connection with no company set sees no evidence", { skip }, async () => {
  const client = await pool.connect();
  try {
    await client.query("begin; set local role vardren_app");
    assert.equal((await client.query("select count(*)::int as n from public.evidence_items")).rows[0].n, 0);
  } finally { await client.query("rollback"); client.release(); }
});

test("the evidence actions work through the company-scoped client, including the custody trail", { skip }, async () => {
  const { evidenceList, custody } = await import("../../src/server/evidence.ts");
  const others = fakeDb({ organization_settings: [], audit_events: [] });
  globalThis.__vardrenTestDb = others;
  const db = scopedDatabase(others, A, { groups: new Set(["evidence"]), pool });
  const capabilities = ["evidence", "ops.core"];
  const ctx = { db, user: { id: userA, name: "Admin A" }, organization: { id: A, name: "Company A", slug: "company-a" }, officer: { id: userA, name: "Admin A", role: "admin", capabilities, roleId: "org-admin", qualifications: [] }, support: null, sites: [{ id: siteA, name: "Site A" }], capabilities, settings: { disabledApps: [] }, roleId: "org-admin" };
  const list = await evidenceList(ctx);
  assert.equal(list.length, 1);
  assert.ok(!leaks(list));
  const item = (await asA().from("evidence_items").select("*").eq("reference", "EV-A").single()).data;
  await custody(ctx, item, "Original file opened");
  const events = (await asA().from("evidence_custody_events").select("action").eq("evidence_id", evA)).data.map((row) => row.action);
  assert.ok(events.includes("Original file opened"));
  const audit = await pool.query("select count(*)::int as n from public.audit_events where organization_id=$1", [A]);
  assert.ok(audit.rows[0].n >= 1, "the custody trigger still writes the audit row");
});
