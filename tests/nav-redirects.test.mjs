import test from "node:test";
import assert from "node:assert/strict";
import { apps, resolveNav, navGroups, overviewApps, overviewFolded } from "../src/config/suite/apps.ts";
import { collections } from "../src/config/suite/collections.ts";
import { roles } from "../src/config/roles.ts";

const appOf = (id) => apps.find((app) => app.id === id);
const colOf = (id) => collections.find((col) => col.id === id);
/** What a role is shown, using the same rules the server applies to a standard role: the application's capabilities, the section's, and the records' read access. */
const canOpen = (role, app, entry) => {
  if (app.needs.length && !app.needs.some((cap) => role.caps.includes(cap))) return false;
  if (entry.needs && !entry.needs.some((cap) => role.caps.includes(cap))) return false;
  if (entry.kind === "collection") { const col = colOf(entry.collection); return col.read.some((cap) => role.caps.includes(cap)) || !!col.self; }
  return true;
};
const availableFor = (role) => apps.filter((app) => !app.needs.length || app.needs.some((cap) => role.caps.includes(cap))).map((app) => ({ ...app, nav: app.nav.filter((entry) => canOpen(role, app, entry)) }));

test("every redirect points at a real section that is not itself folded", () => {
  for (const app of apps) for (const entry of app.nav) {
    if (!entry.redirect) continue;
    const target = appOf(entry.redirect.app)?.nav.find((item) => item.id === entry.redirect.nav);
    assert.ok(target, `${app.id}/${entry.id} redirects to a missing section`);
    assert.ok(!target.redirect && !target.hidden, `${app.id}/${entry.id} redirects to another folded section`);
    assert.ok(entry.hidden, `${app.id}/${entry.id} redirects but is still shown in the rail`);
  }
});

test("a folded section never takes access away: every role that could open it can open where it redirects", () => {
  for (const role of roles) {
    const available = availableFor(role);
    for (const app of available) for (const entry of app.nav) {
      const resolved = resolveNav(available, app.id, entry.id);
      const target = available.find((item) => item.id === resolved.app)?.nav.find((item) => item.id === resolved.nav);
      assert.ok(target, `${role.id}: ${app.id}/${entry.id} resolves to ${resolved.app}/${resolved.nav}, which the role cannot open`);
    }
  }
});

test("someone who cannot open the redirect target keeps the original section", () => {
  const onlyPayroll = [{ ...appOf("payroll"), nav: appOf("payroll").nav }];
  assert.deepEqual(resolveNav(onlyPayroll, "payroll", "timesheets"), { app: "payroll", nav: "timesheets" });
  const both = apps.filter((app) => ["payroll", "workforce"].includes(app.id));
  assert.deepEqual(resolveNav(both, "payroll", "timesheets"), { app: "workforce", nav: "timesheets" });
});

test("old addresses resolve to the pages the audit named", () => {
  const all = apps;
  const expect = { "command/handover": "operations/handover", "hr/policies": "documents/policies", "workplace/policies": "documents/policies", "clients/risk": "documents/risk", "assets/overview": "assets/register", "analytics/hr": "hr/overview", "analytics/workforce": "workforce/overview", "analytics/compliance": "hr/overview", "compliance/overview": "hr/overview", "payroll/overtime": "workforce/overtime", "payroll/costs": "workforce/costs", "compliance/audit": "compliance/matrix", "operations/notebook": "operations/occurrence", "admin/applications": "admin/settings", "patrols/overview": "command/overview", "recruitment/overview": "hr/overview", "portal/overview": "clients/overview" };
  for (const [from, to] of Object.entries(expect)) { const [a, n] = from.split("/"); assert.equal(Object.values(resolveNav(all, a, n)).join("/"), to, from); }
});

test("filtered lists stay reachable for figures that link to them, but leave the rail", () => {
  for (const [a, n] of [["patrols", "exceptions"], ["recruitment", "pool"], ["workforce", "exceptions"]]) {
    const entry = appOf(a).nav.find((item) => item.id === n);
    assert.ok(entry.hidden && !entry.redirect, `${a}/${n}`);
    assert.ok(!navGroups(appOf(a)).some((group) => group.items.some((item) => item.id === n)));
  }
});

test("a shared overview is listed once, by the first application of the group a person can open", () => {
  const officer = roles.find((role) => role.id === "security-officer");
  const officerApps = availableFor(officer);
  assert.ok(officerApps.some((app) => app.id === "patrols") && !officerApps.some((app) => app.id === "command"));
  assert.deepEqual(overviewApps("patrols", officerApps), ["patrols"]);
  const controller = availableFor(roles.find((role) => role.id === "ops-manager"));
  assert.deepEqual(overviewApps("command", controller), ["command", "patrols"]);
  const patrolsOverview = controller.find((app) => app.id === "patrols").nav.find((entry) => entry.id === "overview");
  assert.ok(overviewFolded("patrols", patrolsOverview, controller));
  assert.ok(!overviewFolded("patrols", officerApps.find((app) => app.id === "patrols").nav.find((entry) => entry.id === "overview"), officerApps));
});

test("the twelve modules cover every application exactly once", async () => {
  const { modules, moduleOf } = await import("../src/config/suite/apps.ts");
  assert.equal(modules.length, 12);
  const members = modules.flatMap((module) => module.members);
  assert.equal(new Set(members).size, members.length, "an application is in two modules");
  assert.deepEqual([...members].sort(), apps.map((app) => app.id).sort(), "an application is in no module");
  for (const entry of modules) assert.equal(entry.id, entry.members[0], `${entry.id} should be named after its lead application`);
  assert.equal(moduleOf("compliance").id, "hr");
  assert.equal(moduleOf("payroll").id, "payroll", "payroll is sold separately from workforce");
  assert.deepEqual(modules.filter((module) => module.included).map((module) => module.id).sort(), ["admin", "workplace"]);
});

test("a plan grants whole modules, and plans saved against single applications still apply", async () => {
  const { planIncludes } = await import("../src/config/suite/apps.ts");
  assert.ok(planIncludes(null, "payroll"), "no stored list means every module");
  assert.ok(planIncludes(["hr"], "compliance") && planIncludes(["hr"], "recruitment"), "People includes recruitment and compliance");
  assert.ok(planIncludes(["compliance"], "hr"), "an old plan stored against a member grants the module");
  assert.ok(!planIncludes(["workforce"], "payroll"), "payroll is not part of Workforce");
  assert.ok(!planIncludes(["hr"], "workforce"));
  assert.ok(planIncludes([], "workplace") && planIncludes([], "admin"), "My work and Settings come with every plan");
  assert.ok(!planIncludes(["hr"], "made-up"));
});

test("people reports are their own page in the HR rail and need HR management access", () => {
  const entry = appOf("hr").nav.find((item) => item.id === "reporting");
  assert.ok(entry && !entry.hidden && !entry.redirect);
  assert.deepEqual(entry.needs, ["hr.manage"]);
});
