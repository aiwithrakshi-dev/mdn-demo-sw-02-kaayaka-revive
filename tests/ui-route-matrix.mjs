import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";

const origin = process.env.TEST_BASE_URL || "http://localhost:3000";
const output = "docs/ui-audit/matrix";
const datasetArg = process.argv
  .find(x => x.startsWith("--dataset="))
  ?.split("=")[1];
const onlyArg = process.argv.find(x => x.startsWith("--only="))?.split("=")[1];
const quick = process.argv.includes("--quick");
const widthArg = process.argv
  .find(x => x.startsWith("--widths="))
  ?.split("=")[1];
const runArg = process.argv.find(x => x.startsWith("--run="))?.split("=")[1];
const workerCount = Number(
  process.argv.find(x => x.startsWith("--workers="))?.split("=")[1] || 4
);
const widths = widthArg
  ? widthArg.split(",").map(Number)
  : quick
    ? [360, 1920]
    : [360, 768, 1280, 1920];
const datasets = datasetArg ? [datasetArg] : ["seeded", "empty", "worst"];
const headers = { "X-Requested-With": "XMLHttpRequest" };
const browser = await chromium.launch({ args: ["--no-sandbox"] });
await fs.mkdir(output, { recursive: true });
const owner = await browser.newContext({
  storageState: "/tmp/kaayaka-audit-auth.json",
});
const checked = async response => {
  if (!response.ok())
    throw new Error(`Fixture request failed: ${response.status()}`);
  return response.json();
};
const ws = await checked(await owner.request.get(origin + "/api/v1/workspace"));
const ownerMe = await checked(
  await owner.request.get(origin + "/api/v1/auth/me")
);
if (!ws.estimates?.length || !ws.imports?.length)
  throw new Error(
    "Populated persisted demo workspace required; cannot invent route IDs."
  );
const admin = await browser.newContext();
await checked(
  await admin.request.post(origin + "/api/v1/auth/login", {
    headers,
    data: { email: "admin@kaayaka.demo", password: "Demo@12345" },
  })
);
const adminMe = await checked(
  await admin.request.get(origin + "/api/v1/auth/me")
);
const adminData = await checked(
  await admin.request.get(origin + "/api/v1/admin")
);
const states = {
  owner: await owner.storageState(),
  admin: await admin.storageState(),
};
let tokens;
try {
  tokens = JSON.parse(await fs.readFile("/tmp/kaayaka-ui-tokens.json", "utf8"));
} catch {
  /* one fictional fixture setup, not a production reset */
}
if (!tokens || Date.now() - tokens.generatedAt > 20 * 60 * 1000) {
  const e = ws.estimates.find(
    e => !["won", "lost", "expired"].includes(e.status)
  );
  const quote = await checked(
    await owner.request.post(origin + `/api/v1/estimates/${e.id}/public-link`, {
      headers,
      data: {},
    })
  );
  const reset = await checked(
    await owner.request.post(origin + "/api/v1/auth/forgot-password", {
      headers,
      data: { email: "manager@coolbreeze.demo" },
    })
  );
  const invite = await checked(
    await owner.request.post(origin + "/api/v1/team/invite", {
      headers,
      data: {
        name: "UI route audit",
        email: `ui-audit-${Date.now()}@workspace.demo`,
        role: "sales_rep",
      },
    })
  );
  tokens = {
    generatedAt: Date.now(),
    quote: quote.token,
    reset: reset.demoLink,
    invite: invite.link,
  };
  if (!tokens.quote || !tokens.reset || !tokens.invite)
    throw new Error("Valid public fixture tokens unavailable.");
  await fs.writeFile("/tmp/kaayaka-ui-tokens.json", JSON.stringify(tokens), {
    mode: 0o600,
  });
}
const firstEstimate =
  ws.estimates.find(e => e.status === "won") || ws.estimates[0];
const substitutions = {
  "/app/estimates/:id": firstEstimate.id,
  "/app/inbox/:id": ws.conversations[0].id,
  "/app/calls/:id": ws.calls[0].id,
  "/app/customers/:id": ws.customers[0].id,
  "/app/sequences/:id": ws.sequences[0].id,
  "/app/imports/:id": ws.imports[0].id,
  "/admin/organizations/:id": adminData.organizations[0].id,
};
const manifest = JSON.parse(
  await fs.readFile("client/public/manus-routes.json", "utf8")
);
const routes = manifest.routes.map(({ path }, index) => ({
  key: path,
  path: path.includes(":id")
    ? path.replace(":id", substitutions[path])
    : path === "/reset-password/:token"
      ? new URL(tokens.reset, origin).pathname
      : path === "/invite/:token"
        ? new URL(tokens.invite, origin).pathname
        : path.replace(":token", tokens.quote),
  role: path.startsWith("/admin")
    ? "admin"
    : path.startsWith("/app")
      ? "owner"
      : "guest",
  index,
}));
routes.push(
  {
    key: "/app/estimates?view=table",
    path: "/app/estimates?view=table",
    role: "owner",
    index: routes.length,
  },
  { key: "/404", path: "/404", role: "guest", index: routes.length + 1 }
);
if (routes.some(r => r.path.includes(":")))
  throw new Error("Unresolved manifest route.");
const empty = structuredClone(ws);
for (const key of Object.keys(empty))
  if (Array.isArray(empty[key]) && !["team", "connectors"].includes(key))
    empty[key] = [];
const worst = structuredClone(ws);
const longName =
  "ಶ್ರೀ ಮಹಾಲಕ್ಷ್ಮಿ ಎಲೆಕ್ಟ್ರಿಕಲ್ಸ್ ಮತ್ತು ಸರ್ವಿಸಸ್ · श्री लक्ष्मी गृह सेवा · Chandrashekhara Subramanyam Bengaluru Commercial Services";
const longTitle =
  "ಸಂಪೂರ್ಣ ಅಳವಡಿಕೆ ಮತ್ತು ವಾರ್ಷಿಕ ನಿರ್ವಹಣೆ · पूरे घर की स्थापना और रखरखाव · Multi-site installation and annual maintenance with extended scope";
worst.estimates = Array.from({ length: 10000 }, (_, i) => ({
  ...ws.estimates[i % ws.estimates.length],
  id: i === 0 ? firstEstimate.id : `ui-estimate-${i}`,
  number: `QA-2026-${i + 1}`,
  customerName: longName,
  title: longTitle,
  amount: 1800000 + i,
  area: longName,
  items:
    i < 3
      ? Array.from({ length: 40 }, (_, j) => ({
          description: longTitle,
          quantity: 2,
          unitPrice: 22500,
          total: 45000,
        }))
      : ws.estimates[i % ws.estimates.length].items.slice(0, 1),
}));
worst.customers = Array.from({ length: 10000 }, (_, i) => ({
  ...ws.customers[i % ws.customers.length],
  id: i === 0 ? ws.customers[0].id : `ui-customer-${i}`,
  name: longName,
  area: longName,
}));
for (const key of ["conversations", "visits", "calls"])
  worst[key] = worst[key].map(r => ({
    ...r,
    customerName: longName,
    title: r.title ? longTitle : r.title,
    area: r.area ? longName : r.area,
  }));
worst.sequences = worst.sequences.map(r => ({
  ...r,
  name: longTitle,
  recovered: 18000000,
  enrolled: 10000,
}));
worst.imports = worst.imports.map(r => ({
  ...r,
  filename: `${longTitle}.csv`,
  total: 10000,
  created: 9988,
  errors: 12,
}));
const fixtures = { seeded: ws, empty, worst };
const fixtureBodies = Object.fromEntries(
  Object.entries(fixtures).map(([k, v]) => [k, JSON.stringify(v)])
);
const cache = new Map();
const results = [];
const jobs = datasets.flatMap(dataset =>
  ["light", "dark"].flatMap(theme =>
    widths.map(width => ({ dataset, theme, width }))
  )
);
let cursor = 0;
const redacted = (key, value) =>
  typeof value === "string"
    ? value.replace(/\b[a-f0-9]{64}\b/g, "[redacted]")
    : value;
function publicFixture(body, dataset) {
  if (dataset === "seeded") return body;
  const data = JSON.parse(body);
  if (data.estimate) {
    data.estimate.items =
      dataset === "empty"
        ? []
        : Array.from({ length: 40 }, () => ({
            description: longTitle,
            quantity: 2,
            unitPrice: 22500,
            total: 45000,
          }));
    if (dataset === "worst") {
      data.estimate.customerName = longName;
      data.estimate.title = longTitle;
      data.estimate.amount = 1800000;
    }
  }
  return JSON.stringify(data);
}
async function worker() {
  while (cursor < jobs.length) {
    const { dataset, theme, width } = jobs[cursor++];
    for (const role of ["owner", "admin", "guest"]) {
      const selected = routes.filter(
        r =>
          r.role === role &&
          (!onlyArg ||
            (onlyArg === "/app"
              ? r.key === "/app"
              : r.key.includes(onlyArg))) &&
          (dataset === "seeded" || role !== "guest" || r.key === "/q/:token")
      );
      if (!selected.length) continue;
      const context = await browser.newContext({
        storageState: states[role],
        viewport: { width, height: 1000 },
        reducedMotion: "reduce",
      });
      await context.addInitScript(t => localStorage.setItem("theme", t), theme);
      await context.route("**/api/v1/**", async route => {
        const request = route.request(),
          url = new URL(request.url());
        if (request.method() !== "GET") return route.abort("blockedbyclient");
        if (url.pathname === "/api/v1/workspace")
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: fixtureBodies[dataset],
          });
        if (url.pathname === "/api/v1/auth/me")
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(
              role === "owner" ? ownerMe : role === "admin" ? adminMe : null
            ),
          });
        const key = role + url.pathname + url.search;
        if (!cache.has(key))
          cache.set(
            key,
            (async () => {
              const response = await route.fetch();
              return { status: response.status(), body: await response.text() };
            })()
          );
        const response = await cache.get(key);
        let body = response.body;
        if (url.pathname.startsWith("/api/v1/public/estimates/"))
          body = publicFixture(body, dataset);
        if (dataset === "empty" && url.pathname.startsWith("/api/v1/admin")) {
          const data = JSON.parse(body);
          for (const k of Object.keys(data))
            if (Array.isArray(data[k])) data[k] = [];
          body = JSON.stringify(data);
        }
        return route.fulfill({
          status: response.status,
          contentType: "application/json",
          body,
        });
      });
      const page = await context.newPage();
      let loaded = false;
      for (const r of selected) {
        const errors = [];
        const onError = e => errors.push(e.message);
        const onConsole = m => {
          if (m.type() === "error" && !m.text().includes("401 (Unauthorized)"))
            errors.push(m.text());
        };
        page.on("pageerror", onError);
        page.on("console", onConsole);
        const result = { route: r.key, dataset, theme, width, errors };
        try {
          if (!loaded) {
            await page.goto(origin + r.path, { waitUntil: "networkidle" });
            loaded = true;
          } else
            await page.evaluate(path => {
              history.pushState({}, "", path);
              dispatchEvent(new PopStateEvent("popstate"));
            }, r.path);
          await page.waitForTimeout(100);
          await page
            .locator(".loading-view")
            .first()
            .waitFor({ state: "hidden", timeout: 45000 });
          await page.waitForTimeout(250);
          await page.evaluate(() => document.fonts.ready);
          if (await page.locator(".error-boundary").count())
            throw new Error("React error boundary rendered");
          const pathname = new URL(page.url()).pathname;
          if (pathname !== new URL(r.path, origin).pathname)
            throw new Error(`Unexpected redirect to ${pathname}`);
          if (
            r.key === "/terms" &&
            !(await page.locator("h1").innerText())
              .toLowerCase()
              .includes("terms")
          )
            throw new Error("Terms content mismatch");
          const geometry = await page.evaluate(() => {
            const heading = document.querySelector(
              ".page-content .page-heading, .page-content .detail-title"
            );
            const main = document.querySelector(".page-content");
            const pad = main
              ? parseFloat(getComputedStyle(main).paddingLeft)
              : 0;
            const gridDelta =
              heading && main
                ? Math.abs(
                    heading.getBoundingClientRect().left -
                      main.getBoundingClientRect().left -
                      pad
                  )
                : 0;
            const controls = Array.from(
              document.querySelectorAll(".icon-btn,.btn,.quote-action")
            ).filter(e => e.getBoundingClientRect().height > 0);
            const offCenter = controls
              .filter(e => {
                const s = getComputedStyle(e);
                return (
                  s.alignItems !== "center" || s.justifyContent !== "center"
                );
              })
              .map(
                e =>
                  e.getAttribute("aria-label") ||
                  e.textContent.trim().slice(0, 60)
              );
            const clippedControls = controls
              .filter(
                e =>
                  e.classList.contains("btn") &&
                  e.scrollWidth > e.clientWidth + 1
              )
              .map(e => e.textContent.trim().slice(0, 60));
            return {
              overflow: document.documentElement.scrollWidth > innerWidth + 1,
              gridDelta,
              offCenter,
              clippedControls,
            };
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
          Object.assign(result, geometry, {
            heading: await page
              .locator("h1")
              .first()
              .textContent()
              .catch(() => null),
            violations: axe.violations.map(v => ({
              id: v.id,
              impact: v.impact,
              nodes: v.nodes
                .slice(0, 5)
                .map(n => ({ target: n.target, summary: n.failureSummary })),
            })),
          });
          const filename = `${String(r.index).padStart(2, "0")}-${dataset}-${width}-${theme}.png`;
          await page.screenshot({
            path: `${output}/${filename}`,
            fullPage: true,
            animations: "disabled",
          });
          result.screenshot = filename;
        } catch (e) {
          result.error = String(e);
        }
        page.off("pageerror", onError);
        page.off("console", onConsole);
        results.push(result);
        if (
          result.error ||
          result.overflow ||
          result.gridDelta > 1 ||
          result.offCenter?.length ||
          result.clippedControls?.length ||
          result.errors.length ||
          result.violations?.some(v =>
            ["serious", "critical"].includes(v.impact)
          )
        )
          console.log(
            "ISSUE",
            r.key,
            dataset,
            theme,
            width,
            result.error ||
              JSON.stringify({
                overflow: result.overflow,
                grid: result.gridDelta,
                controls: result.offCenter,
                clippedControls: result.clippedControls,
                violations: result.violations,
                errors,
              })
          );
        if (results.length % 20 === 0)
          console.log(`UI matrix progress: ${results.length} screens`);
        await fs.writeFile(
          `${output}/results${datasetArg ? `-${datasetArg}` : ""}${runArg ? `-${runArg}` : onlyArg ? "-targeted" : ""}.json`,
          JSON.stringify(
            {
              generatedAt: new Date().toISOString(),
              fixtures:
                "Seeded persisted records; empty and worst-case data intercepted only in these browser contexts. Worst case includes 10,000 estimates/customers, long Kannada/Hindi/English labels, ₹18 lakh+, and 40 quote items. No test form submitted.",
              routes: routes.map(r => r.key),
              results,
            },
            redacted,
            2
          )
        );
      }
      await context.close();
    }
  }
}
try {
  await Promise.all(
    Array.from({ length: Math.min(4, Math.max(1, workerCount)) }, () =>
      worker()
    )
  );
} finally {
  await owner.close();
  await admin.close();
  await browser.close();
}
const failed = results.filter(
  r =>
    r.error ||
    r.overflow ||
    r.gridDelta > 1 ||
    r.offCenter?.length ||
    r.clippedControls?.length ||
    r.errors.length ||
    r.violations?.some(v => ["serious", "critical"].includes(v.impact))
);
console.log(
  JSON.stringify({
    screens: results.length,
    failed: failed.length,
    datasets,
    widths,
  })
);
process.exitCode = failed.length ? 1 : 0;
