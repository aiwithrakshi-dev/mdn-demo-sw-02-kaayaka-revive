import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
const output = "docs/audit-evidence";
const origin = process.env.TEST_BASE_URL || "http://localhost:3000";
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox"],
});
const results = [];
try {
  for (const theme of ["light", "dark"])
    for (const width of [360, 768, 1280, 1440, 1920]) {
      const context = await browser.newContext({
        viewport: { width, height: 1000 },
      });
      await context.addInitScript(t => localStorage.setItem("theme", t), theme);
      const page = await context.newPage();
      for (const route of [
        "/",
        "/login",
        "/signup",
        "/forgot-password",
        "/privacy",
        "/terms",
        "/404",
      ]) {
        const errors = [];
        const handler = error => errors.push(error.message);
        const onConsole = message => {
          if (
            message.type() === "error" &&
            !(
              route === "/404" &&
              /Failed to load resource.*404/.test(message.text())
            )
          )
            errors.push(message.text());
        };
        page.on("pageerror", handler);
        page.on("console", onConsole);
        let result = { route, theme, width, errors };
        try {
          await page.goto(origin + route, { waitUntil: "networkidle" });
          if (await page.locator(".error-boundary").count())
            throw new Error("Error boundary rendered");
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
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth + 1
          );
          await page.screenshot({
            path: `${output}/public-${route.replaceAll("/", "") || "landing"}-${width}-${theme}.png`,
            fullPage: true,
          });
          result = {
            ...result,
            overflow,
            violations: axe.violations.map(v => ({
              id: v.id,
              impact: v.impact,
              nodes: v.nodes
                .map(n => ({ target: n.target, summary: n.failureSummary }))
                .slice(0, 12),
            })),
          };
        } catch (error) {
          result.error = String(error);
        }
        results.push(result);
        page.off("pageerror", handler);
        page.off("console", onConsole);
        await fs.writeFile(
          `${output}/public-audit.json`,
          JSON.stringify(
            { generatedAt: new Date().toISOString(), results },
            null,
            2
          )
        );
        console.log(
          theme,
          width,
          route,
          result.error ||
            `${result.violations.length} findings; overflow=${result.overflow}`
        );
      }
      await context.close();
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
