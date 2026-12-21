import test from "node:test";
import assert from "node:assert/strict";
import { roles } from "../src/config/roles.ts";
import { apps } from "../src/config/suite/apps.ts";
import { isFrontlineAccount, frontlineCapabilities, frontlineAppAllowed, frontlineSectionAllowed, frontlineCollectionScope, frontlineCollectionCanCreate, frontlineSuiteActionAllowed, frontlineOperationalRecordAllowed } from "../src/domain/frontline-access.ts";

const officers = ["security-officer", "retail-crime-officer", "door-supervisor", "mobile-response", "event-steward", "event-security"];
test("only frontline and unknown officer roles are restricted, never delegated management", () => {
  for (const role of roles) {
    assert.equal(isFrontlineAccount(role.id === "org-admin" ? "admin" : "officer", role.id), officers.includes(role.id), role.id);
  }
  for (const membership of ["admin", "supervisor", "controller"]) assert.equal(isFrontlineAccount(membership), false);
  assert.equal(isFrontlineAccount("officer", "unknown"), true);
  assert.equal(isFrontlineAccount("officer"), true);
});
test("custom capability grants cannot expand the frontline ceiling", () => {
  const all = [...new Set(roles.flatMap((role) => role.caps))];
  const caps = frontlineCapabilities(all);
  assert.deepEqual([...caps].sort(), ["evidence", "events", "medical.firstaid", "ops.core", "safety", "security.ops"].sort());
});
test("frontline navigation only contains operational and personal sections", () => {
  assert.deepEqual(apps.filter((app) => frontlineAppAllowed(app.id)).map((app) => app.id).sort(), ["communications", "documents", "operations", "patrols", "workplace"]);
  for (const section of ["incidents", "occurrence", "notebook", "statements"]) assert.ok(frontlineSectionAllowed("operations", section));
  for (const [app, section] of [["operations", "overview"], ["operations", "safeguarding"], ["patrols", "routes"], ["command", "board"], ["workforce", "roster"], ["documents", "risk"], ["workplace", "home"], ["intelligence", "persons"]]) assert.equal(frontlineSectionAllowed(app, section), false);
});
test("personal collections and published instructions are scoped separately", () => {
  assert.equal(frontlineCollectionScope("shifts"), "own");
  assert.equal(frontlineCollectionScope("payslips"), "own");
  assert.equal(frontlineCollectionScope("assignment-instructions"), "published");
  assert.equal(frontlineCollectionScope("policies"), "published");
  assert.equal(frontlineCollectionScope("hr-cases"), "denied");
  assert.equal(frontlineCollectionScope("persons"), "denied");
  assert.equal(frontlineCollectionCanCreate("assignment-instructions"), false);
});
test("direct suite requests default to denied, including company-wide searches", () => {
  for (const action of ["calendar.mine","attendance.clockIn","attendance.clockOut","patrols.available","patrols.scan","safety.checkIn","safety.assist","workforce.respond","employees.get"]) assert.equal(frontlineSuiteActionAllowed(action), true, action);
  for (const action of ["suite.dashboard","suite.search","home.overview","workers.list","employees.list","workforce.roster","workforce.assign","payroll.export","compliance.matrix","suite.setApp","theo.status","unrecognised"]) assert.equal(frontlineSuiteActionAllowed(action), false, action);
});
test("bulk record access is limited to own reports and shared operational resources", () => {
  assert.ok(frontlineOperationalRecordAllowed("notebook", {}, true));
  assert.equal(frontlineOperationalRecordAllowed("notebook", {}, false), false);
  assert.equal(frontlineOperationalRecordAllowed("submissions", {templateId:"witness-statement"}, false), false);
  assert.ok(frontlineOperationalRecordAllowed("occurrences", {}, false));
  for (const type of ["records","intel","staff","reviews","clinicalReports"]) assert.equal(frontlineOperationalRecordAllowed(type, {}, true), false);
});

test("frontline officers cannot manually create payroll timesheets", () => {
  assert.equal(frontlineCollectionCanCreate("timesheets"), false);
  assert.equal(frontlineCollectionScope("timesheets"), "own");
});
