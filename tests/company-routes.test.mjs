import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { workspaceSegments, appIdForSegment, companyPath, segmentForApp } from "../src/config/routes.ts";
import { apps, entryNav, resolveNav } from "../src/config/suite/apps.ts";
import { safeCompanyNext } from "../src/domain/safe-next.ts";

const root = new URL("..", import.meta.url).pathname;

test("every application has its own address segment, and addresses map back to the application", () => {
  const segments = new Set();
  for (const app of apps) {
    const segment = segmentForApp(app.id);
    assert.ok(segment, `${app.id} has no segment`);
    assert.ok(!segments.has(segment), `${segment} is used twice`);
    segments.add(segment);
    assert.equal(appIdForSegment(segment), app.id);
    assert.equal(companyPath(app.id, "x"), `/company/${segment}/x`);
  }
  assert.equal(companyPath(), "/company");
});

test("application segments never collide with the fixed pages under /company", () => {
  const fixed = readdirSync(join(root, "src/app/company")).filter((name) => statSync(join(root, "src/app/company", name)).isDirectory() && !/^[[(_]/.test(name));
  for (const name of fixed) assert.equal(appIdForSegment(name), null, `/company/${name} would be shadowed by an application`);
  assert.ok(fixed.includes("notifications") && fixed.includes("profile"));
});

test("each application's entry section exists, and folded sections resolve to a section that exists", () => {
  for (const app of apps) {
    const entry = entryNav(app);
    assert.ok(app.nav.some((item) => item.id === entry), `${app.id} entry ${entry} is missing`);
    for (const item of app.nav) {
      const resolved = resolveNav(apps, app.id, item.id);
      const target = apps.find((candidate) => candidate.id === resolved.app);
      assert.ok(target?.nav.some((candidate) => candidate.id === resolved.nav), `${app.id}/${item.id} resolves to a missing section`);
    }
  }
});

test("sign-in only returns to a path inside the company workspace", () => {
  assert.equal(safeCompanyNext("/company"), "/company");
  assert.equal(safeCompanyNext("/company/workforce/open"), "/company/workforce/open");
  for (const bad of [null, undefined, "", "https://example.com", "//example.com", "/\\example.com", "/company/../admin", "/company//x", "/companyx", "/company/a/b/c", "/login", "javascript:alert(1)", `/company/${"a".repeat(200)}`]) assert.equal(safeCompanyNext(bad), null, String(bad));
});

test("the company workspace is real routes, not a rewrite onto the old single-page application", () => {
  const config = readFileSync(join(root, "next.config.ts"), "utf8");
  assert.doesNotMatch(config, /source: "\/company/);
  for (const file of ["layout.tsx", "page.tsx", "loading.tsx", "error.tsx", "not-found.tsx", "[app]/page.tsx", "[app]/[section]/page.tsx"]) assert.ok(statSync(join(root, "src/app/company", file)).isFile(), `${file} is missing`);
  assert.equal(statSync(join(root, "src/prototype/suite/workspace.tsx"), { throwIfNoEntry: false }), undefined, "the old screen engine must stay removed");
});

test("the company layout decides access on the server and never trusts the browser's organisation", () => {
  const session = readFileSync(join(root, "src/server/company-session.ts"), "utf8");
  assert.match(session, /await context\(/);
  assert.match(session, /status: "redirect"/);
  assert.match(session, /\^\\\/company/, "the return path must be restricted to /company");
  const route = readFileSync(join(root, "src/app/api/session/organisation/route.ts"), "utf8");
  assert.match(route, /verifySameOrigin\(request\)/);
  assert.match(route, /available\.some\(\(item\) => item\.id === organizationId\)/);
  assert.match(route, /HttpOnly/);
});

test("pages do not read the browser's storage or an organisation id from the address", () => {
  for (const file of ["src/app/company/layout.tsx", "src/app/company/[app]/page.tsx", "src/app/company/[app]/[section]/page.tsx"]) {
    const text = readFileSync(join(root, file), "utf8");
    assert.doesNotMatch(text, /sessionStorage|localStorage|searchParams/, file);
  }
});
