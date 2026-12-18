import { defineConfig } from "@playwright/test";

/**
 * End-to-end tests against the synthetic development environment (see docs/development-environment.md in the dev-environment PR).
 * Start it with `npm run dev:db:reset`, then run `npm run test:e2e`. The tests skip themselves when .dev/accounts.json is missing.
 * Set VARDREN_E2E_URL to test another local address. They refuse anything that is not localhost.
 */
const baseURL = process.env.VARDREN_E2E_URL ?? "http://localhost:3055";
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(baseURL)) throw new Error("End-to-end tests only run against a local development server.");

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  reporter: [["list"]],
  use: { baseURL, viewport: { width: 1440, height: 900 }, trace: "off" },
});
