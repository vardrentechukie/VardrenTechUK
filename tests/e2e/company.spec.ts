import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { expect, test, type BrowserContext } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/**
 * The company workspace as real routes: server-side session checks, deep links, history, not-found, role scope and tenant isolation.
 * Uses only synthetic accounts from the local development environment, signed in through the real sign-in endpoints.
 */
const available = existsSync(".dev/accounts.json");
test.skip(!available, "Needs the synthetic development environment (.dev/accounts.json).");

// Sign-in is rate limited, so each synthetic account signs in once and its session is kept (git-ignored) for a few minutes, even if a worker restarts.
type Cookies = Awaited<ReturnType<(typeof import("../../scripts/dev-db/login.mjs"))["login"]>>;
const SESSION_FILE = ".dev/e2e-sessions.json";
const readSessions = (): Record<string, { at: number; cookies: Cookies }> => { try { return JSON.parse(readFileSync(SESSION_FILE, "utf8")); } catch { return {}; } };
async function signedIn(browser: import("@playwright/test").Browser, key: string, org = "northgate-security") {
  const id = `${key}@${org}`;
  const saved = readSessions();
  if (!saved[id] || Date.now() - saved[id].at > 10 * 60_000) {
    const { login } = await import("../../scripts/dev-db/login.mjs");
    saved[id] = { at: Date.now(), cookies: await login(key, org) };
    writeFileSync(SESSION_FILE, JSON.stringify({ ...readSessions(), [id]: saved[id] }));
  }
  const context = await browser.newContext();
  await context.addCookies(saved[id].cookies);
  return context;
}
const organisationId = async (context: BrowserContext, baseURL: string) => {
  const response = await context.request.post("/api/suite", { data: { action: "suite.apps", input: null }, headers: { origin: baseURL } });
  const body = await response.json();
  if (!body.result) throw new Error(`suite.apps failed: ${response.status()} ${JSON.stringify(body).slice(0, 200)}`);
  return body.result.organization.id as string;
};

test("signed-out visitors are sent to sign in and keep the address they asked for", async ({ page }) => {
  await page.goto("/company/workforce/roster");
  await page.waitForURL(/\/login/);
  expect(new URL(page.url()).searchParams.get("next")).toBe("/company/workforce/roster");
});

test("deep links, links between sections, history and reload all work", async ({ browser }) => {
  const context = await signedIn(browser, "admin");
  const page = await context.newPage();
  await page.goto("/company/workforce/roster");
  await expect(page.getByRole("heading", { name: "Schedule" })).toBeVisible();
  await page.getByRole("navigation", { name: "Workforce sections" }).getByRole("link", { name: "Open shifts" }).click();
  await expect(page).toHaveURL(/\/company\/workforce\/open$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/company\/workforce\/roster$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Schedule" })).toBeVisible();
  await page.getByRole("navigation", { name: "Applications" }).getByRole("link", { name: "People" }).click();
  await expect(page).toHaveURL(/\/company\/people\//);
  await context.close();
});

test("unknown applications and sections show a not-found page inside the shell", async ({ browser }) => {
  const context = await signedIn(browser, "admin");
  const page = await context.newPage();
  for (const path of ["/company/nope", "/company/workforce/not-a-section"]) {
    await page.goto(path);
    await expect(page.getByText("That page is not available")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Applications" })).toBeVisible();
  }
  await context.close();
});

test("an officer cannot open applications their role does not include", async ({ browser }) => {
  const context = await signedIn(browser, "officer");
  const page = await context.newPage();
  await page.goto("/company/payroll/overview");
  await expect(page.getByText("That page is not available")).toBeVisible();
  await context.close();
});

test("a forged organisation cookie cannot show another company's workspace", async ({ browser, baseURL }) => {
  const northgate = await signedIn(browser, "admin");
  const northgateId = await organisationId(northgate, baseURL!);
  await northgate.close();
  const harbour = await signedIn(browser, "admin", "harbour-guarding");
  await harbour.addCookies([{ name: "vardren_org", value: northgateId, url: baseURL! }]);
  const page = await harbour.newPage();
  await page.goto("/company/workforce/roster");
  await expect(page.getByText("The workspace could not be loaded")).toBeVisible();
  await expect(page.getByText("Northgate")).toHaveCount(0);
  const response = await harbour.request.post("/api/session/organisation", { data: { organizationId: northgateId }, headers: { origin: baseURL! } });
  expect(response.status()).toBe(403);
  await harbour.close();
});

test("the organisation cookie route refuses requests from other sites", async ({ browser, baseURL }) => {
  const context = await signedIn(browser, "admin");
  const id = await organisationId(context, baseURL!);
  const response = await context.request.post("/api/session/organisation", { data: { organizationId: id }, headers: { origin: "https://example.invalid" } });
  expect(response.status()).toBe(403);
  await context.close();
});

test("appearance can be chosen from the account menu and survives a reload", async ({ browser }) => {
  const context = await signedIn(browser, "admin");
  const page = await context.newPage();
  await page.goto("/company");
  await page.getByRole("button", { name: /account menu/ }).click();
  await page.getByRole("menuitem", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await context.close();
});

test("search opens from the keyboard and finds sections", async ({ browser }) => {
  const context = await signedIn(browser, "admin");
  const page = await context.newPage();
  await page.goto("/company");
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await page.getByRole("button", { name: "Search" }).waitFor();
  await page.waitForTimeout(1000);
  await page.keyboard.press("Control+k");
  await page.getByRole("textbox", { name: "Search" }).fill("schedule");
  await page.getByRole("button", { name: /Workforce · Schedule/ }).click();
  await expect(page).toHaveURL(/\/company\/workforce\//);
  await context.close();
});

for (const theme of ["light", "dark"] as const) {
  test(`Today and the schedule have no serious accessibility violations (${theme})`, async ({ browser }) => {
    const context = await signedIn(browser, "admin");
    await context.addInitScript((value) => localStorage.setItem("vardren-theme-preference", value), theme);
    const page = await context.newPage();
    for (const path of ["/company", "/company/people/employees"]) {
      await page.goto(path);
      await expect(page.locator("main")).toContainText(/\w/);
      await page.waitForTimeout(1500);
      const results = await new AxeBuilder({ page }).exclude("nextjs-portal").analyze();
      const serious = results.violations.filter((item) => item.impact === "serious" || item.impact === "critical");
      expect(serious.map((item) => `${item.id}: ${item.nodes.length}`), `${path} ${theme}`).toEqual([]);
    }
    await context.close();
  });
}
