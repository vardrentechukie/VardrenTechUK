import { defineConfig } from "@playwright/test";

/**
 * Visual and accessibility tests for the shared component catalogue (Storybook). Run `npm run build-storybook` first.
 * Baselines live in tests/visual/__screenshots__ and are generated on Linux (Chromium); regenerate with `npm run test:visual -- --update-snapshots`.
 */
export default defineConfig({
  testDir: "tests/visual",
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFilePath}/{arg}{ext}",
  fullyParallel: true,
  reporter: [["list"]],
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: "disabled" } },
  use: { baseURL: "http://127.0.0.1:6007", viewport: { width: 900, height: 700 }, trace: "off" },
  webServer: { command: "node scripts/static-server.mjs .dev/storybook-static 6007", url: "http://127.0.0.1:6007/index.json", reuseExistingServer: true, timeout: 30_000 },
});
