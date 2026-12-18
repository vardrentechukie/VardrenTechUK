import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const themes = ["light", "dark", "control"] as const;

type Entry = { id: string; type: string };
let stories: Entry[] = [];

test.beforeAll(async ({ request }) => {
  const index = await (await request.get("/index.json")).json() as { entries: Record<string, Entry> };
  stories = Object.values(index.entries).filter((entry) => entry.type === "story");
});

test("the catalogue has stories", () => { expect(stories.length).toBeGreaterThan(5); });

for (const theme of themes) {
  test(`every story is accessible and visually stable in ${theme}`, async ({ page }) => {
    test.setTimeout(180_000);
    for (const story of stories) {
      await page.goto(`/iframe.html?id=${story.id}&viewMode=story&globals=theme:${theme}`);
      await page.waitForSelector("#storybook-root > *", { timeout: 15_000 });
      await page.evaluate(() => document.fonts.ready);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      const serious = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
      expect(serious.map((violation) => `${story.id}: ${violation.id} (${violation.nodes.length})`), `${story.id} in ${theme}`).toEqual([]);
      await expect(page.locator("#storybook-root")).toHaveScreenshot(`${story.id}.${theme}.png`);
    }
  });
}
