import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
const origin = process.env.TEST_BASE_URL || "http://localhost:3000";
const quick = process.argv.includes("--quick");
const output = "docs/audit-evidence";
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox"],
});
const auth = await browser.newContext();
const login = await auth.request.post(`${origin}/api/v1/auth/login`, {
  data: { email: "owner@coolbreeze.demo", password: "Demo@12345" },
  headers: { "X-Requested-With": "XMLHttpRequest" },
});
if (!login.ok())
  throw new Error(`Demo login failed: ${login.status()} ${await login.text()}`);
const ws = await (await auth.request.get(`${origin}/api/v1/workspace`)).json();
if (!ws.estimates?.length)
  throw new Error("Demo workspace empty: do not record a false route pass.");
const storageState = await auth.storageState();
await fs.writeFile(
  "/tmp/kaayaka-audit-auth.json",
  JSON.stringify(storageState),
  { mode: 0o600 }
);

const e =
  ws.estimates.find(e => !["won", "lost", "expired"].includes(e.status)) ||
  ws.estimates[0];
const linkResponse = await auth.request.post(
  `${origin}/api/v1/estimates/${e.id}/public-link`,
  { headers: { "X-Requested-With": "XMLHttpRequest" }, data: {} }
);
if (!linkResponse.ok())
  throw new Error(`Public link mint failed ${linkResponse.status()}`);
e.publicToken = (await linkResponse.json()).token;
await auth.close();
const manifest = JSON.parse(
  await fs.readFile("client/public/manus-routes.json", "utf8")
);
const subst = {
  "/app/estimates/:id": e.id,
  "/app/inbox/:id": ws.conversations[0]?.id,
  "/app/calls/:id": ws.calls[0]?.id,
  "/app/customers/:id": ws.customers[0]?.id,
  "/app/sequences/:id": ws.sequences[0]?.id,
  "/app/imports/:id": ws.imports[0]?.id,
};
const routes = manifest.routes
  .filter(r => r.path.startsWith("/app") || r.path.startsWith("/q/"))
  .map(r =>
    r.path.includes(":token")
      ? r.path.replace(":token", e.publicToken)
      : r.path.includes(":id") && subst[r.path]
        ? r.path.replace(":id", subst[r.path])
        : r.path
  )
  .filter(p => !p.includes(":"));
const excluded = manifest.routes
  .filter(
    r =>
      !routes.some(
        p =>
          p === r.path ||
          (r.path.includes(":id") &&
            p === r.path.replace(":id", subst[r.path] || ":id")) ||
          (r.path.includes(":token") &&
            p === r.path.replace(":token", e.publicToken))
      )
  )
  .map(r => r.path);
const matrix = ["light", "dark"].flatMap(theme =>
  (quick ? [360, 1440] : [360, 768, 1280, 1440, 1920]).map(width => ({
    theme,
    width,
  }))
);
const results = [];
let cursor = 0;
async function worker() {
  while (cursor < matrix.length) {
    const { theme, width } = matrix[cursor++];
    const context = await browser.newContext({
      storageState,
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
      const onConsole = message => {
        if (message.type() === "error") errors.push(message.text());
      };
      page.on("pageerror", onError);
      page.on("console", onConsole);
      let result = { route, theme, width, errors };
      try {
        await page.evaluate(p => {
          history.pushState({}, "", p);
          dispatchEvent(new PopStateEvent("popstate"));
        }, route);
        await page.waitForTimeout(250);
        await page
          .locator(".loading-view")
          .first()
          .waitFor({ state: "hidden", timeout: 20000 })
          .catch(() => {});
        await page.waitForTimeout(150);
        if (await page.locator(".error-boundary").count())
          throw new Error(
            "Error boundary rendered: this is not valid route evidence"
          );
        const resolvedPath = new URL(page.url()).pathname;
        const name = `${route.replace(/[^a-z0-9]/gi, "-").replace(/^-|-$/g, "")}-${width}-${theme}`;
        await page.screenshot({
          path: `${output}/${name}.png`,
          fullPage: true,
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
          resolvedPath,
          themeApplied: await page.locator("html").getAttribute("class"),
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
      } catch (error) {
        result.error = String(error);
      }
      results.push(result);
      console.log(
        theme,
        width,
        route,
        result.error ||
          `${result.violations.length} findings; overflow=${result.overflow}`
      );
      page.off("pageerror", onError);
      page.off("console", onConsole);
      await fs.writeFile(
        `${output}/route-audit.json`,
        JSON.stringify(
          {
            generatedAt: new Date().toISOString(),
            origin,
            mode: quick ? "quick" : "four-width",
            excluded,
            results,
          },
          (_key, value) =>
            typeof value === "string"
              ? value.replace(/\b[a-f0-9]{64}\b/g, "[redacted]")
              : value,
          2
        )
      );
    }
    await context.close();
  }
}
try {
  await Promise.all([worker(), worker()]);
} finally {
  await browser.close();
}
const failed = results.filter(
  r =>
    r.error ||
    r.overflow ||
    r.errors.length ||
    r.resolvedPath !== r.route ||
    r.violations?.some(v => ["serious", "critical"].includes(v.impact))
);
console.log(
  JSON.stringify({ screens: results.length, failed: failed.length, excluded })
);
process.exitCode = failed.length ? 1 : 0;
