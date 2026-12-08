import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
const origin = process.env.TEST_BASE_URL || "http://localhost:3000";
const output = "docs/audit-evidence";
const headers = { "X-Requested-With": "XMLHttpRequest" };
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox"],
});
const results = [];
const redact = (_key, value) =>
  typeof value === "string"
    ? value.replace(/\b[a-f0-9]{64}\b/g, "[redacted]")
    : value;
try {
  const owner = await browser.newContext({
    storageState: JSON.parse(
      await fs.readFile("/tmp/kaayaka-audit-auth.json", "utf8")
    ),
  });
  const wsResponse = await owner.request.get(origin + "/api/v1/workspace");
  if (!wsResponse.ok()) throw new Error("Stored owner session expired");
  const ws = await wsResponse.json();
  const estimate = ws.estimates.find(
    e => !["won", "lost", "expired"].includes(e.status)
  );
  const minted = await owner.request.post(
    `${origin}/api/v1/estimates/${estimate.id}/public-link`,
    { headers, data: {} }
  );
  const quoteToken = (await minted.json()).token;
  const reset = await owner.request.post(
    origin + "/api/v1/auth/forgot-password",
    { headers, data: { email: "manager@coolbreeze.demo" } }
  );
  const resetLink = (await reset.json()).demoLink;
  const invite = await owner.request.post(origin + "/api/v1/team/invite", {
    headers,
    data: {
      name: "Route audit invitation",
      email: `route-audit-${Date.now()}@workspace.demo`,
      role: "sales_rep",
    },
  });
  const inviteLink = (await invite.json()).link;
  if (!quoteToken || !resetLink || !inviteLink)
    throw new Error("Valid token route fixtures unavailable");
  await owner.close();
  const routes = [
    [resetLink, "reset-password"],
    [inviteLink, "invitation"],
    [`/unsubscribe/${quoteToken}`, "unsubscribe"],
  ];
  for (const theme of ["light", "dark"])
    for (const width of [360, 768, 1280, 1440, 1920]) {
      const context = await browser.newContext({
        viewport: { width, height: 1000 },
      });
      await context.addInitScript(t => localStorage.setItem("theme", t), theme);
      const page = await context.newPage();
      for (const [route, name] of routes) {
        const errors = [];
        const onError = error => errors.push(error.message);
        const onConsole = message => {
          if (message.type() === "error") errors.push(message.text());
        };
        page.on("pageerror", onError);
        page.on("console", onConsole);
        let result = { route: `/${name}/:token`, theme, width, errors };
        try {
          await page.goto(origin + route, { waitUntil: "networkidle" });
          await page
            .locator(".loading-view")
            .first()
            .waitFor({ state: "hidden", timeout: 30000 });
          await page.getByRole("heading", { level: 1 }).waitFor();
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
            path: `${output}/${name}-${width}-${theme}.png`,
            fullPage: true,
          });
        } catch (error) {
          result.error = String(error);
        }
        page.off("pageerror", onError);
        page.off("console", onConsole);
        results.push(result);
        await fs.writeFile(
          `${output}/token-audit.json`,
          JSON.stringify(
            {
              generatedAt: new Date().toISOString(),
              fixtures:
                "Valid unconsumed demo reset/invite; unsubscribe confirmation not submitted",
              results,
            },
            redact,
            2
          )
        );
        console.log(
          theme,
          width,
          name,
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
