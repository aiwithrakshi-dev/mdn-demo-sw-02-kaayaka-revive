import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
const origin = process.env.TEST_BASE_URL || "http://localhost:3000";
const output = "docs/audit-evidence";
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox"],
});
const results = [];
try {
  const auth = await browser.newContext();
  const response = await auth.request.post(origin + "/api/v1/auth/login", {
    headers: { "X-Requested-With": "XMLHttpRequest" },
    data: { email: "admin@kaayaka.demo", password: "Demo@12345" },
  });
  if (!response.ok()) throw new Error(`Admin login ${response.status()}`);
  const data = await (await auth.request.get(origin + "/api/v1/admin")).json();
  if (!data.organizations?.length)
    throw new Error("Missing real admin organizations");
  const state = await auth.storageState();
  await auth.close();
  const routes = [
    "/admin",
    "/admin/organizations",
    `/admin/organizations/${data.organizations[0].id}`,
    "/admin/users",
    "/admin/system",
  ];
  for (const theme of ["light", "dark"])
    for (const width of [360, 768, 1280, 1440, 1920]) {
      const context = await browser.newContext({
        storageState: state,
        viewport: { width, height: 1000 },
      });
      await context.addInitScript(t => localStorage.setItem("theme", t), theme);
      const page = await context.newPage();
      for (const route of routes) {
        const errors = [];
        const onError = error => errors.push(error.message);
        const onConsole = message => {
          if (message.type() === "error") errors.push(message.text());
        };
        page.on("pageerror", onError);
        page.on("console", onConsole);
        let result = { route, theme, width, errors };
        try {
          await page.goto(origin + route, { waitUntil: "networkidle" });
          await page
            .locator(".loading-view")
            .first()
            .waitFor({ state: "hidden", timeout: 60000 });
          if (await page.locator(".error-boundary").count())
            throw new Error("Error boundary rendered");
          if (!new URL(page.url()).pathname.startsWith("/admin"))
            throw new Error("Admin redirect instead of intended screen");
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
              nodes: v.nodes
                .slice(0, 8)
                .map(n => ({ target: n.target, summary: n.failureSummary })),
            })),
          };
          await page.screenshot({
            path: `${output}/${route.replaceAll("/", "-").slice(1)}-${width}-${theme}.png`,
            fullPage: true,
          });
        } catch (error) {
          result.error = String(error);
        }
        page.off("pageerror", onError);
        page.off("console", onConsole);
        results.push(result);
        await fs.writeFile(
          `${output}/admin-audit.json`,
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
    r.errors.length ||
    r.overflow ||
    r.violations?.some(v => ["serious", "critical"].includes(v.impact))
);
console.log(JSON.stringify({ screens: results.length, failed: failed.length }));
process.exitCode = failed.length ? 1 : 0;
