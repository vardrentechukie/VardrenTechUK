#!/usr/bin/env node
/**
 * Development only. Seeds a local, disposable database with synthetic organisations, people and operational records so every
 * signed-in screen can be rendered and tested. Nothing here is real: names, licence numbers and addresses are invented.
 *
 * Accounts are created through Better Auth's real sign-up and two-factor enrolment (MFA is mandatory), so authentication and
 * tenant isolation are exercised exactly as in production. Passwords and TOTP secrets are written to .dev/accounts.json (git-ignored).
 *
 * Prerequisites: scripts/dev-db/migrate.sh run, PostgREST and `next dev` running (see scripts/dev-db/README.md).
 * Usage: node scripts/dev-db/seed.mjs
 */
import { createHmac, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import pg from "pg";

const BASE = process.env.DEV_APP_URL ?? "http://localhost:3055";
const DB = process.env.DATABASE_URL ?? "postgres://postgres@localhost:5439/vardren_dev?host=/tmp";
const host = new URL(DB.replace("postgres://", "http://")).hostname;
if (!["localhost", "127.0.0.1"].includes(host) && !DB.includes("host=/")) throw new Error("Refusing to seed a database that is not local.");
const db = new pg.Pool({ connectionString: DB });

let seed = 20261218;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const pick = (list) => list[Math.floor(rnd() * list.length)];
const PASSWORD = "Synthetic-Dev-Pass-2026!";

/* ---- TOTP (RFC 6238) so scripts can complete the mandatory second factor ---- */
const base32 = (text) => { const map = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, value = 0; const out = []; for (const ch of text.replace(/=+$/, "")) { value = (value << 5) | map.indexOf(ch); bits += 5; if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(out); };
export const totp = (secret, at = Date.now()) => { const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(Math.floor(at / 30000))); const h = createHmac("sha1", base32(secret)).update(counter).digest(); const o = h[19] & 15; return String(((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000)).padStart(6, "0"); };

const headers = { "content-type": "application/json", origin: BASE };
const cookieJar = (res, jar) => { for (const line of res.headers.getSetCookie()) { const [pair] = line.split(";"); const [k, ...v] = pair.split("="); jar.set(k, v.join("=")); } };
const cookieHeader = (jar) => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
async function api(path, body, jar) {
  await db.query('delete from "rateLimit"');
  const res = await fetch(BASE + "/api/auth" + path, { method: "POST", headers: { ...headers, cookie: cookieHeader(jar) }, body: JSON.stringify(body) });
  cookieJar(res, jar);
  const text = await res.text();
  if (!res.ok) throw new Error(`${path} ${res.status} ${text.slice(0, 200)}`);
  return JSON.parse(text || "{}");
}

async function account(email, name) {
  const jar = new Map();
  const up = await api("/sign-up/email", { email, password: PASSWORD, name }, jar);
  const enable = await api("/two-factor/enable", { password: PASSWORD }, jar);
  const secret = new URL(enable.totpURI).searchParams.get("secret");
  await api("/two-factor/verify-totp", { code: totp(secret) }, jar);
  return { id: up.user.id, email, name, secret };
}

/* ---- synthetic organisations ---- */
const firstNames = ["Amara", "Callum", "Priya", "Owen", "Zainab", "Liam", "Sophie", "Tomasz", "Aisha", "Rory", "Megan", "Dev", "Chloe", "Jamal", "Freya", "Kofi", "Niamh", "Elliot", "Sana", "Hugo", "Ruth", "Ibrahim", "Lena", "Marcus", "Ffion", "Callie", "Idris", "Beth", "Arjun", "Nora"];
const lastNames = ["Okafor", "Reid", "Patel", "Hughes", "Malik", "Walsh", "Turner", "Nowak", "Rahman", "Gallagher", "Price", "Shah", "Bennett", "Clarke", "Murray", "Mensah", "Doyle", "Foster", "Iqbal", "Lindqvist", "Evans", "Sesay", "Brandt", "Hale", "Jones", "Wood", "Pugh", "Cole", "Nair", "Kerr"];
const siteDefs = [
  ["Riverside Retail Park", "RRP", "North West", "retail", "M17 8PL"], ["Canal Quay Offices", "CQO", "North West", "corporate", "M3 4AB"],
  ["Northgate Distribution Centre", "NDC", "Yorkshire", "logistics", "WF10 5QT"], ["St Anne's Hospital Car Parks", "SAH", "Yorkshire", "healthcare", "LS9 7TF"],
  ["Foundry Lane Student Village", "FLS", "North West", "education", "M13 9PL"], ["Marlow Retail Centre", "MRC", "Midlands", "retail", "B5 4TD"],
];
const clientDefs = ["Riverside Property Partners", "Canal Quay Estates", "Northgate Logistics plc", "Leeds Teaching Trust (synthetic)", "Foundry Student Living", "Marlow Centre Management"];

const accounts = [];
async function addAccount(spec) { const a = await account(spec.email, spec.name); accounts.push({ ...a, org: spec.org, roleId: spec.roleId, role: spec.role, password: PASSWORD }); return a; }

async function seedOrg(def, people) {
  const orgId = randomUUID();
  const owner = accounts.find((a) => a.org === def.slug && a.roleId === "org-admin");
  await db.query("insert into organizations (id,name,slug,created_by) values ($1,$2,$3,$4)", [orgId, def.name, def.slug, owner.id]);
  await db.query("insert into tenant_entitlements (organization_id, plan, overrides, apps) values ($1,'enterprise','{}'::jsonb,null)", [orgId]).catch(() => undefined);
  await db.query("insert into organization_settings (organization_id, settings) values ($1,'{}'::jsonb) on conflict do nothing", [orgId]).catch(() => undefined);

  await db.query("insert into organization_profiles (organization_id,profile,onboarding_step,completed_steps,onboarding_completed_at,revision) values ($1,$2,'review',$3,now(),1)", [orgId, JSON.stringify({ company: { tradingName: def.name } }), ["company", "services", "compliance", "contacts", "sites", "operations", "modules", "team", "review"]]);
  const siteIds = [];
  for (const [name, code, region, environment, postcode] of siteDefs.slice(0, def.sites)) {
    const { rows } = await db.query("insert into sites (organization_id,name,code,region,address,environment,jurisdiction,client) values ($1,$2,$3,$4,$5,$6,'england',$7) returning id", [orgId, name, code, region, `${name}, ${postcode}`, environment, clientDefs[siteDefs.findIndex((s) => s[1] === code)]]);
    siteIds.push(rows[0].id);
  }
  const employees = [];
  let number = 1000;
  const roleForUser = new Map(accounts.filter((a) => a.org === def.slug).map((a) => [a.email, a]));
  const roster = [...people];
  for (let i = 0; i < def.headcount; i += 1) roster.push({ first: firstNames[i % firstNames.length], last: lastNames[(i * 7 + 3) % lastNames.length], roleId: i % 9 === 0 ? "supervisor" : "security-officer", title: i % 9 === 0 ? "Security Supervisor" : "Security Officer" });
  for (const person of roster) {
    number += 1;
    const acct = person.email ? roleForUser.get(person.email) : null;
    const userId = acct?.id ?? null;
    if (userId) {
      await db.query("insert into app_users (id) values ($1) on conflict do nothing", [userId]);
      await db.query("insert into profiles (id,full_name) values ($1,$2) on conflict do nothing", [userId, `${person.first} ${person.last}`]);
      await db.query("insert into organization_members (organization_id,user_id,role,role_id,site_ids,capabilities,qualifications,disabled) values ($1,$2,$3,$4,$5,'{}','{}',false)", [orgId, userId, acct.role, acct.roleId, siteIds]);
    }
    const homeSites = person.office ? siteIds : [siteIds[number % siteIds.length]];
    const { rows } = await db.query(
      "insert into employees (organization_id,user_id,employee_number,first_name,last_name,email,phone,job_title,department,employment_type,contracted_hours,site_ids,start_date,status,activated_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'active',now()) returning id",
      [orgId, userId, `E${number}`, person.first, person.last, person.email ?? `${person.first}.${person.last}${number}@example.test`.toLowerCase(), `07700 900${String(number).slice(-3)}`, person.title, person.office ? "Management" : "Operations", person.office ? "permanent" : pick(["permanent", "permanent", "part-time", "zero-hours"]), person.office ? 40 : pick([40, 36, 24, 0]), homeSites, `20${20 + (number % 6)}-0${1 + (number % 9)}-15`]);
    employees.push({ id: rows[0].id, userId, roleId: person.roleId, name: `${person.first} ${person.last}`, sites: homeSites, officer: !person.office });
  }

  // shifts: previous 7 days to next 14 days; officers only (shifts.officer_id references the user, so only people with accounts hold them)
  const holders = employees.filter((e) => e.userId && e.officer);
  const now = new Date(); now.setUTCMinutes(0, 0, 0);
  let shiftCount = 0;
  for (let day = -7; day <= 14; day += 1) {
    for (const site of siteIds) {
      for (const [startHour, length] of [[6, 12], [18, 12]]) {
        if (!holders.length) break;
        const who = holders[(shiftCount + day + 14) % holders.length];
        const start = new Date(now); start.setUTCDate(start.getUTCDate() + day); start.setUTCHours(startHour);
        const end = new Date(start.getTime() + length * 3600_000);
        const status = end < now ? "ended" : start <= now ? "active" : "scheduled";
        await db.query("insert into shifts (organization_id,site_id,officer_id,starts_at,ends_at,status) values ($1,$2,$3,$4,$5,$6)", [orgId, site, who.userId, start, end, status]);
        shiftCount += 1;
      }
    }
  }

  const reporter = employees.find((e) => e.userId)?.userId ?? owner.id;
  const categories = [["Crime", "Theft"], ["Security", "Trespass"], ["Fire", "Fire alarm activation"], ["Medical", "First aid given"], ["Security", "Suspicious activity"], ["Crime", "Assault"], ["Health and safety", "Hazard identified"], ["Operational", "Alarm activation"]];
  const reporterName = employees.find((e) => e.userId)?.name ?? "Synthetic officer";
  for (let i = 0; i < 24; i += 1) {
    const occurred = new Date(now.getTime() - i * 9 * 3600_000 - Math.floor(rnd() * 3600_000));
    const status = i < 6 ? "open" : i < 10 ? "in-review" : "closed";
    const [category, sub] = categories[i % categories.length];
    const priority = i % 11 === 0 ? "critical" : i % 4 === 0 ? "urgent" : "routine";
    const siteId = siteIds[i % siteIds.length];
    const reference = `INC-${def.slug.slice(0, 2).toUpperCase()}-${2000 + i}`;
    const summary = "Synthetic record created for interface testing. No real person or event.";
    // The application reads incidents from this document, so it has the same shape the app writes.
    const details = { id: reference, ref: reference, category, sub, title: `${sub} reported`, priority, siteId, zone: "General", status: status === "open" ? "open" : status === "closed" ? "closed" : "awaiting-review", state: status === "open" ? "submitted" : status === "closed" ? "closed" : "in-review", reportedAt: occurred.toISOString(), reportedBy: reporterName, summary, assigned: [], linked: [], timeline: [], discipline: "Security" };
    await db.query("insert into incidents (organization_id,site_id,reference,title,category,priority,status,description,location,details,occurred_at,reported_by,assigned_to) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13)",
      [orgId, siteId, reference, details.title, category, priority, status, summary, pick(["Main entrance", "Loading bay", "Car park level 2", "Reception", "Perimeter fence"]), JSON.stringify(details), occurred, reporter, reporter]);
  }


  // suite records through the generic engine's table
  const refs = {};
  const rec = async (collection, status, sensitivity, data, employeeId = null, siteId = null) => {
    refs[collection] = (refs[collection] ?? 0) + 1;
    const prefix = { licences: "LIC", "training-records": "TRN", "leave-requests": "LVE", absences: "ABS", clients: "CLI", vacancies: "VAC", applicants: "APP", "response-jobs": "RSP", shifts: "SHF" }[collection];
    await db.query("insert into suite_records (organization_id,collection,reference,status,sensitivity,employee_id,site_id,data,created_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [orgId, collection, `${prefix}-${String(refs[collection]).padStart(5, "0")}`, status, sensitivity, employeeId, siteId, data, owner.id]);
  };
  const day = (offset) => new Date(Date.now() + offset * 86400_000).toISOString().slice(0, 10);
  for (const name of clientDefs.slice(0, def.sites)) await rec("clients", "active", "standard", { name, industry: "Synthetic client", address: "Invented address" });
  for (const [i, e] of employees.filter((x) => x.officer).entries()) {
    const expiry = [day(-12), day(18), day(75), day(240), day(420)][i % 5];
    await rec("licences", expiry < day(0) ? "expired" : expiry < day(60) ? "expiring" : "valid", "hr", { licenceType: i % 4 === 0 ? "Door Supervision" : "Security Guarding", number: `0000 0000 ${String(1000 + i).padStart(4, "0")} ${String(i % 10000).padStart(4, "0")}`, expiry, verifiedOn: day(-90) }, e.id);
    await rec("training-records", "completed", "standard", { course: pick(["First Aid at Work", "Conflict Management", "Fire Marshal", "Manual Handling", "Site Induction"]), date: day(-200 + i), result: "Pass", expiry: day(60 + i * 9) }, e.id);
    if (i % 5 === 1) await rec("leave-requests", i % 2 ? "submitted" : "approved", "hr", { leaveType: "Annual leave", startDate: day(10 + i), endDate: day(14 + i), hours: 40 }, e.id);
    if (i % 8 === 3) await rec("absences", "reported", "hr", { absenceType: "Sickness", startDate: day(-2), reason: "Synthetic example" }, e.id);
  }
  // rostered shifts for the Workforce application (the suite collection, which is what the roster and open-shift tray read)
  const rosterable = employees.filter((e) => e.officer);
  let n = 0;
  for (let d = -3; d <= 14; d += 1) {
    for (const [si, site] of siteIds.entries()) {
      for (const [kind, start, end] of [["Day", "07:00", "19:00"], ["Night", "19:00", "07:00"]]) {
        n += 1;
        const open = n % 7 === 0;
        const who = rosterable[(n + si) % rosterable.length];
        await rec("shifts", open ? "open" : d < 0 ? "completed" : n % 3 ? "confirmed" : "assigned", "standard", { date: day(d), start, end, kind, post: pick(["Main gate", "Reception", "Mobile patrol", "CCTV room"]), role: "Security Officer", breakMinutes: 30, checkCallMinutes: kind === "Night" ? 60 : null, qualifications: ["SIA Security Guarding"] }, open ? null : who.id, site);
      }
    }
  }
  await rec("vacancies", "published", "standard", { title: "Security Officer (SIA)", department: "Operations", employmentType: "Permanent", openings: 3, salaryRange: "£12.80 to £14.10 per hour", closing: day(21), description: "Synthetic vacancy for interface testing.", requirements: "Valid SIA licence." }, null, siteIds[0]);
  for (const [i, status] of ["applied", "screening", "interview", "offer"].entries()) await rec("applicants", status, "hr", { firstName: firstNames[i + 10], lastName: lastNames[i + 12], email: `candidate${i}@example.test`, source: "Careers page", rating: "Good", rightToWorkClaimed: true, holdsSia: i % 2 === 0 });
  await rec("response-jobs", "received", "standard", { jobType: "Alarm activation", premises: siteDefs[0][0], receivedAt: new Date().toISOString() }, null, siteIds[0]);

  // communications through the real function so sequence numbers and integrity hashes are set the way the app sets them
  const members = employees.filter((e) => e.userId);
  const channels = [["All staff", "announcement", "organisation", null], ["Control room", "group", "members", null], [siteDefs[0][0], "site", "site", siteIds[0]]];
  for (const [name, kind, access, siteId] of channels) {
    const { rows } = await db.query("insert into chat_channels (organization_id,kind,access,posting,name,site_id,created_by) values ($1,$2,$3,'all',$4,$5,$6) returning id", [orgId, kind, access, name, siteId, owner.id]);
    for (const m of members) await db.query("insert into chat_members (organization_id,channel_id,member_kind,user_id,role) values ($1,$2,'staff',$3,'member') on conflict do nothing", [orgId, rows[0].id, m.userId]);
    const lines = ["Morning all, handover notes are in the occurrence book.", "Gate 3 barrier is being repaired until 14:00.", "Reminder: licence checks due this week for expiring cards."];
    for (const body of lines) await db.query("select chat_post($1,$2,'staff',$3,null,$4,'message','normal',null,'{}',null,'all',$5,true)", [orgId, rows[0].id, members[0].userId, body, randomUUID()]).catch((error) => { if (!seedOrg.warned) { console.warn("chat_post skipped:", error.message); seedOrg.warned = true; } });
  }
  return { orgId, siteIds, employees: employees.length, shifts: shiftCount };
}

async function main() {
  const already = await db.query("select count(*)::int as n from organizations");
  if (already.rows[0].n > 0) throw new Error("The database already has organisations. Run scripts/dev-db/migrate.sh first to start from an empty one.");
  const orgs = [
    { slug: "northgate-security", name: "Northgate Security (synthetic)", sites: 6, headcount: 26 },
    { slug: "harbour-guarding", name: "Harbour Guarding (synthetic)", sites: 3, headcount: 10 },
  ];
  const specs = [
    ["admin", "org-admin", "admin", "Alex", "Morgan", "Operations Director"], ["scheduler", "scheduler", "supervisor", "Sam", "Fletcher", "Scheduler"],
    ["hr", "hr-manager", "supervisor", "Hannah", "Bright", "HR Manager"], ["supervisor", "supervisor", "supervisor", "Dylan", "Cross", "Security Supervisor"],
    ["controller", "control-operator", "controller", "Carys", "Lowe", "Control Room Operator"], ["officer", "security-officer", "officer", "Omar", "Vance", "Security Officer"],
    ["officer2", "security-officer", "officer", "Tessa", "Greene", "Security Officer"], ["payroll", "payroll-officer", "supervisor", "Paula", "Yeo", "Payroll Officer"],
  ];
  const people = {};
  for (const org of orgs) {
    people[org.slug] = [];
    for (const [key, roleId, role, first, last, title] of specs.filter(([key]) => org.slug === "northgate-security" || ["admin", "scheduler", "officer"].includes(key))) {
      const email = `${key}@${org.slug}.example.test`;
      await addAccount({ email, name: `${first} ${last}`, org: org.slug, roleId, role });
      people[org.slug].push({ first, last, roleId, title, email, office: roleId !== "security-officer" });
    }
  }
  const platform = await account("platform@example.test", "Platform Admin");
  accounts.push({ ...platform, org: "(platform)", roleId: "platform-admin", password: PASSWORD });
  for (const a of accounts) { await db.query("insert into app_users (id) values ($1) on conflict do nothing", [a.id]); await db.query("insert into profiles (id,full_name) values ($1,$2) on conflict do nothing", [a.id, a.name]); }
  const summary = {};
  for (const org of orgs) summary[org.slug] = await seedOrg(org, people[org.slug]);
  mkdirSync(".dev", { recursive: true });
  writeFileSync(".dev/accounts.json", JSON.stringify({ note: "Synthetic development accounts only. Never reuse these credentials.", baseUrl: BASE, accounts }, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  console.log(`${accounts.length} accounts written to .dev/accounts.json`);
  await db.end();
}
main().catch((error) => { console.error(error); process.exit(1); });
