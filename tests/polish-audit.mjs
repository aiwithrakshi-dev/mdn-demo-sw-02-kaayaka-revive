import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
const origin = process.env.TEST_BASE_URL || "http://localhost:3000";
const output = "docs/audit-evidence";
const routes = [
  "/app",
  "/app/analytics",
  "/app/estimates",
  "/app/customers",
  "/app/calls",
  "/app/sequences",
  "/app/campaigns",
  "/app/imports",
];
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox"],
});
const results = [];
try {
  for (const theme of ["light", "dark"]) {
    for (const width of [360, 768, 1280, 1440, 1920]) {
      const context = await browser.newContext({
        storageState: "/tmp/kaayaka-audit-auth.json",
        viewport: { width, height: 1000 },
      });
      await context.addInitScript(t => localStorage.setItem("theme", t), theme);
      const page = await context.newPage();
      await page.goto(origin + "/app", { waitUntil: "networkidle" });
      await page
        .locator(".metric-featured .metric-value")
        .waitFor({ timeout: 60000 });
      for (const route of routes) {
        const errors = [];
        const onError = e => errors.push(e.message);
        const onConsole = m => {
          if (m.type() === "error") errors.push(m.text());
        };
        page.on("pageerror", onError);
        page.on("console", onConsole);
        let result = { route, theme, width, errors };
        try {
          await page.evaluate(path => {
            history.pushState({}, "", path);
            dispatchEvent(new PopStateEvent("popstate"));
          }, route);
          await page.waitForTimeout(250);
          await page
            .locator(".loading-view")
            .first()
            .waitFor({ state: "hidden", timeout: 30000 });
          if (await page.locator(".error-boundary").count())
            throw new Error("Error boundary rendered");
          if (new URL(page.url()).pathname !== route)
            throw new Error("Unexpected route redirect");
          await page.screenshot({
            path: `${output}/polish-${route.replaceAll("/", "-")}-${width}-${theme}.png`,
            fullPage: true,
            animations: "disabled",
          });
          const axe = await new AxeBuilder({ page })
            .withTags([
              "wcag2a",
              "wcag2aa",
              "wcag21a",
              "wcag21aa",
              "wcag22a",
              "wcag22aa",
            ])
            .analyze();
          result = {
            ...result,
            overflow: await page.evaluate(
              () => document.documentElement.scrollWidth > innerWidth + 1
            ),
            violations: axe.violations.map(v => ({
              id: v.id,
              impact: v.impact,
              nodes: v.nodes.length,
            })),
          };
        } catch (error) {
          result.error = error.message;
        }
        results.push(result);
        page.off("pageerror", onError);
        page.off("console", onConsole);
        await fs.writeFile(
          `${output}/polish-audit.json`,
          JSON.stringify(results, null, 2)
        );
        console.log(
          theme,
          width,
          route,
          result.error ||
            `${result.violations?.length || 0} findings; overflow=${result.overflow}`
        );
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}
const failed = results.filter(
  r =>
    r.error ||
    r.overflow ||
    r.errors.length ||
    r.violations?.some(v => ["serious", "critical"].includes(v.impact))
);
console.log(JSON.stringify({ screens: results.length, failed: failed.length }));
process.exitCode = failed.length ? 1 : 0;
