import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { roles, theoRoleIds } from "../src/config/roles.ts";
import { apps, navGroups, entryNav, orderedNav } from "../src/config/suite/apps.ts";

const capabilityIds = [...readFileSync("src/domain/admin.ts", "utf8").match(/export const capabilityIds=\[(.*?)\]/s)[1].matchAll(/"([a-z.]+)"/g)].map((match) => match[1]);

test("Theo is granted to administrators, schedulers and payroll officers and nobody else", () => {
  assert.deepEqual([...theoRoleIds].sort(), ["org-admin", "payroll-officer", "scheduler"]);
  assert.deepEqual(roles.filter((role) => role.caps.includes("ai.theo")).map((role) => role.id).sort(), ["org-admin", "payroll-officer", "scheduler"]);
  for (const id of ["security-officer", "supervisor", "ops-manager", "operations-director", "hr-manager", "control-operator", "recruiter", "compliance-officer"]) assert.ok(!roles.find((role) => role.id === id).caps.includes("ai.theo"), `${id} must not have Theo`);
});

test("the Theo capability is part of the role settings schema", () => {
  assert.ok(capabilityIds.includes("ai.theo"));
});

test("the server derives the Theo capability itself and checks it on the Theo endpoint", () => {
  const context = readFileSync("src/server/context.ts", "utf8");
  assert.match(context, /filter\(\(cap\)=>cap!=="ai\.theo"\)/, "a saved role setting or personal grant must not be able to add or keep it");
  assert.match(context, /theoRoleIds\.includes\(roleId\)/);
  const suite = readFileSync("src/server/suite.ts", "utf8");
  assert.match(suite, /async function theoStatus\(ctx: Context\) \{\s*requireCapability\(ctx, "ai\.theo"\);/);
  assert.match(suite, /case "theo\.status": return theoStatus\(ctx\);/);
  assert.match(suite, /theo: can\(ctx, "ai\.theo"\)/);
});

test("every application's side rail lists each section once and loses none", () => {
  for (const app of apps) {
    const flat = orderedNav(app).map((item) => item.id);
    assert.equal(new Set(flat).size, flat.length, `${app.id} lists a section twice`);
    assert.deepEqual([...flat].sort(), app.nav.filter((item) => !item.hidden).map((item) => item.id).sort(), `${app.id} loses or invents a section`);
    assert.equal(entryNav(app), flat[0]);
  }
});

test("the side rail only shows sections the person can open", () => {
  const workforce = apps.find((app) => app.id === "workforce");
  const reduced = { id: "workforce", nav: workforce.nav.filter((item) => item.id !== "costs" && item.id !== "overview") };
  const ids = navGroups(reduced).flatMap((group) => group.items.map((item) => item.id));
  assert.ok(!ids.includes("costs") && !ids.includes("overview"));
  assert.equal(navGroups(reduced).at(-1).label, "Approvals");
  assert.equal(entryNav(reduced), "roster");
  assert.equal(navGroups({ id: "workforce", nav: [] }).length, 0);
});

test("sections missing from a layout still appear under More", () => {
  const extra = { id: "payroll", nav: [...apps.find((app) => app.id === "payroll").nav, { id: "new-thing", label: "New thing", kind: "view", view: "x" }] };
  const groups = navGroups(extra);
  assert.equal(groups.at(-1).label, "More");
  assert.deepEqual(groups.at(-1).items.map((item) => item.id), ["new-thing"]);
});

test("applications that share a sidebar entry keep their own ids, and every member exists", async () => {
  const { destinations, destinationOf, destinationApps, foldedIntoLead, destinationLabel } = await import("../src/config/suite/apps.ts");
  const ids = new Set(apps.map((app) => app.id));
  const seen = new Set();
  for (const group of destinations) for (const id of group.members) { assert.ok(ids.has(id), `${id} is not an application`); assert.ok(!seen.has(id), `${id} is in two destinations`); seen.add(id); }
  assert.equal(destinationOf("patrols").id, "command");
  const available = ["command", "patrols", "evidence", "recruitment"].map((id) => ({ id }));
  assert.deepEqual(destinationApps({ id: "patrols" }, available).map((app) => app.id), ["command", "patrols"]);
  assert.equal(foldedIntoLead("patrols", available), true);
  assert.equal(foldedIntoLead("command", available), false);
  // Someone who can open only Patrols still gets an entry for it, not nothing.
  assert.equal(foldedIntoLead("patrols", [{ id: "patrols" }]), false);
  assert.equal(destinationLabel("evidence", "Evidence"), "Incidents and records");
  assert.equal(destinationLabel("payroll", "Payroll"), "Payroll");
});
