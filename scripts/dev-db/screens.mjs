#!/usr/bin/env node
/**
 * Development only. Signs in synthetic accounts through the real sign-in and second-factor endpoints, then screenshots routes
 * at desktop, tablet and mobile sizes. Usage: node scripts/dev-db/screens.mjs <output-dir> [theme] [filter]
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { login, accounts } from "./login.mjs";
const { chromium } = createRequire("/opt/node-tools/")("playwright");
const [out = "screens", theme = "light", filter = ""] = process.argv.slice(2);
const { baseUrl } = accounts();
const sizes = { desktop: { width: 1440, height: 900 }, tablet: { width: 820, height: 1180 }, mobile: { width: 390, height: 844 } };
const targets = [
  ["admin", "/company", "company-today"], ["admin", "/company/workforce/roster", "workforce-roster"], ["admin", "/company/workforce/open", "workforce-open-shifts"],
  ["admin", "/company/people/employees", "hr-directory"], ["admin", "/company/people/leave", "hr-leave"], ["admin", "/company/recruitment/applicants", "recruitment-applicants"],
  ["admin", "/company/compliance/matrix", "compliance-matrix"], ["admin", "/company/compliance/licences", "compliance-licences"],
  ["admin", "/company/operations/incidents", "ops-incidents"], ["admin", "/company/intelligence/reports", "intel-reports"],
  ["admin", "/company/clients/sites", "clients-sites"], ["admin", "/company/communications/messages", "communications"], ["admin", "/company/reports", "reports"],
  ["admin", "/company/settings", "settings"], ["controller", "/company/command", "command"], ["officer", "/company", "officer-home"], ["platform@example.test", "/console", "platform-console"],
];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const sessions = new Map();
for (const [who, path, name] of targets) {
  if (filter && !new RegExp(filter).test(name)) continue;
  if (!sessions.has(who)) sessions.set(who, await login(who));
  for (const [label, viewport] of Object.entries(sizes)) {
    const context = await browser.newContext({ viewport, colorScheme: theme === "dark" ? "dark" : "light", deviceScaleFactor: 1, isMobile: label === "mobile", hasTouch: label !== "desktop" });
    await context.addCookies(sessions.get(who));
    await context.addInitScript((t) => { try { localStorage.setItem("vardren-theme-preference", t); } catch {} }, theme);
    const page = await context.newPage();
    try { await page.goto(baseUrl + path, { waitUntil: "load", timeout: 90000 }); await page.waitForTimeout(5000); await page.screenshot({ path: `${out}/${name}.${label}.png` }); console.log("ok", name, label, page.url().replace(baseUrl, "")); }
    catch (error) { console.log("FAIL", name, label, String(error.message).slice(0, 80)); }
    await context.close();
  }
}
await browser.close();
