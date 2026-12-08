import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";

const origin = process.env.TEST_BASE_URL || "http://localhost:3000";
const phase = process.argv.includes("--before") ? "before" : "after";
const output = `docs/ui-audit/campaigns/${phase}`;
const fixturePath = "/tmp/kaayaka-campaign-fixtures.json";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
await fs.mkdir(output, { recursive: true });
const owner = await browser.newContext({
  storageState: "/tmp/kaayaka-audit-auth.json",
});
let fixture;
try {
  fixture = JSON.parse(await fs.readFile(fixturePath, "utf8"));
} catch {
  const read = async path => {
    const response = await owner.request.get(origin + "/api/v1" + path);
    if (!response.ok())
      throw new Error(`Fixture GET failed: ${response.status()}`);
    return response.json();
  };
  fixture = { ws: await read("/workspace"), me: await read("/auth/me") };
  await fs.writeFile(fixturePath, JSON.stringify(fixture), { mode: 0o600 });
}
await owner.close();
const longName =
  "ಶ್ರೀ ಮಹಾಲಕ್ಷ್ಮಿ ಸರ್ವಿಸಸ್ · श्री लक्ष्मी गृह सेवा · Chandrashekhara Subramanyam Bengaluru Commercial Services";
const datasets = {
  seeded: fixture.ws,
  empty: structuredClone(fixture.ws),
  worst: structuredClone(fixture.ws),
};
datasets.empty.customers = [];
datasets.empty.campaigns = [];
datasets.empty.sequences = [];
datasets.worst.customers = datasets.worst.customers.map(c => ({
  ...c,
  name: longName,
  area: longName,
}));
datasets.worst.sequences = datasets.worst.sequences.map(s => ({
  ...s,
  name: longName,
}));
datasets.worst.campaigns = Array.from({ length: 6 }, (_, i) => ({
  ...(fixture.ws.campaigns[i % fixture.ws.campaigns.length] || {}),
  id: `campaign-stress-${i}`,
  name: longName + " " + "AnnualMaintenance".repeat(12),
  audience: "service_due",
  status: "active",
  sent: 10000,
  replies: 9999,
  visits: 9999,
  recovered: 1800000000,
}));
const widths =
  phase === "before"
    ? [360, 768, 1280]
    : [360, 600, 768, 900, 1024, 1280, 1440, 1920];
const results = [],
  interactions = [],
  jobs = [];
for (const dataset of phase === "before"
  ? ["seeded", "worst"]
  : Object.keys(datasets))
  for (const width of widths)
    for (const theme of ["light", "dark"]) jobs.push({ dataset, width, theme });
async function contextFor(dataset, width, theme, motion = "reduce") {
  const context = await browser.newContext({
    storageState: "/tmp/kaayaka-audit-auth.json",
    viewport: { width, height: 1000 },
    reducedMotion: motion,
  });
  await context.addInitScript(t => localStorage.setItem("theme", t), theme);
  await context.route("**/api/v1/**", async route => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    if (request.method() !== "GET") return route.abort("blockedbyclient");
    if (path === "/api/v1/workspace")
      return route.fulfill({ json: datasets[dataset] });
    if (path === "/api/v1/auth/me") return route.fulfill({ json: fixture.me });
    return route.fulfill({ response: await route.fetch() });
  });
  return context;
}
async function navigate(page) {
  await page.goto(origin + "/app/campaigns", { waitUntil: "networkidle" });
  await expect(
    page.getByRole("heading", { name: "Campaigns", exact: true })
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
}
async function geometry(page) {
  return page.evaluate(() => {
    const rect = e => e.getBoundingClientRect();
    const visible = e => rect(e).width && rect(e).height;
    const faults = [];
    const panels = [
      ...document.querySelectorAll(
        ".ops-campaign-layout .panel, .ops-campaign-page > .panel, .ops-page > .panel"
      ),
    ].filter(
      e =>
        e.querySelector(".ops-results-grid") ||
        e.closest(".ops-campaign-layout")
    );
    const bodyInsets = panels
      .map(p => {
        const heading = p.querySelector("h2"),
          body = p.querySelector(
            "form, .panel-body, .ops-audience-list, .ops-results-grid"
          );
        const first = body?.firstElementChild;
        if (!heading || !first) return null;
        const inset = rect(first).left - rect(p).left - 1;
        const expected = parseFloat(
          getComputedStyle(p).getPropertyValue("--panel-padding")
        );
        if (inset < expected - 1)
          faults.push(
            `Missing panel inset: ${heading.textContent} (${inset}px)`
          );
        return { title: heading.textContent, inset, expected };
      })
      .filter(Boolean);
    for (const input of document.querySelectorAll(
      '.ops-radio-list input[type="radio"]'
    )) {
      const r = rect(input),
        text = input.closest("label").querySelector("span");
      if (r.width > 20 || r.height > 20)
        faults.push(`Oversized radio: ${r.width}×${r.height}`);
      if (r.right > rect(text).left - 4)
        faults.push("Radio collides with label");
    }
    const clipped = [
      ...document.querySelectorAll(
        ".ops-audience-row strong, .ops-audience-row small, .ops-result-card h3, .ops-result-metrics b, .ops-result-metrics dt, .ops-result-metrics dd"
      ),
    ]
      .filter(visible)
      .filter(
        e =>
          e.scrollWidth > e.clientWidth + 1 ||
          e.scrollHeight > e.clientHeight + 1
      );
    if (clipped.length)
      faults.push(`${clipped.length} clipped name/area/metric elements`);
    const overlap = (a, b) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    for (const parent of document.querySelectorAll(
      ".ops-audience-row, .ops-result-metrics, .ops-campaign-layout, .ops-radio-list label"
    )) {
      const children = [...parent.children].filter(visible);
      for (let i = 0; i < children.length; i++)
        for (let j = i + 1; j < children.length; j++)
          if (overlap(rect(children[i]), rect(children[j])))
            faults.push(
              `Sibling overlap in ${parent.className || "audience choice"}`
            );
    }
    const controls = [
      ...document.querySelectorAll(".ops-campaign-layout .btn"),
    ];
    if (controls.some(e => e.scrollWidth > e.clientWidth + 1))
      faults.push("Clipped launch button");
    if (document.documentElement.scrollWidth > innerWidth + 1)
      faults.push("Root horizontal overflow");
    const stack = document.querySelector(".ops-campaign-page");
    if (stack && parseFloat(getComputedStyle(stack).rowGap) < 24)
      faults.push("Campaign sections lack 24px separation");
    const form = document.querySelector(".ops-campaign-layout form");
    if (form && parseFloat(getComputedStyle(form).rowGap) < 16)
      faults.push("Form fields lack 16px separation");
    return {
      faults,
      bodyInsets,
      radioCount: document.querySelectorAll(
        '.ops-radio-list input[type="radio"]'
      ).length,
    };
  });
}
let cursor = 0;
async function worker() {
  while (cursor < jobs.length) {
    const job = jobs[cursor++],
      context = await contextFor(job.dataset, job.width, job.theme);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => {
      if (m.type() === "error") errors.push(m.text());
    });
    const result = { ...job, errors };
    try {
      await navigate(page);
      Object.assign(result, await geometry(page));
      if (phase === "after") {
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
        result.violations = axe.violations
          .filter(v => ["serious", "critical"].includes(v.impact))
          .map(v => ({
            id: v.id,
            impact: v.impact,
            targets: v.nodes.map(n => n.target),
          }));
      }
      result.screenshot = `${job.dataset}-${job.width}-${job.theme}.png`;
      await page.screenshot({
        path: `${output}/${result.screenshot}`,
        fullPage: true,
        animations: "disabled",
      });
    } catch (e) {
      result.error = String(e);
    }
    results.push(result);
    await context.close();
    if (results.length % 8 === 0)
      console.log(
        `${phase}: ${results.length}/${jobs.length} Campaigns views checked`
      );
  }
}
try {
  await Promise.all([worker(), worker(), worker()]);
  if (phase === "after") {
    const context = await contextFor("seeded", 360, "light", "no-preference"),
      page = await context.newPage();
    const test = async (name, fn) => {
      try {
        await fn();
        interactions.push({ name, passed: true });
      } catch (e) {
        interactions.push({ name, passed: false, error: String(e) });
      }
    };
    await navigate(page);
    await test("Keyboard audience selection and visible focus", async () => {
      const radios = page.getByRole("radio");
      await radios.first().focus();
      await page.keyboard.press("ArrowDown");
      await expect(radios.nth(1)).toBeChecked();
      expect(
        await radios.nth(1).evaluate(e => getComputedStyle(e).outlineStyle)
      ).not.toBe("none");
      for (const target of [
        page.getByLabel("Follow-up sequence"),
        page.getByRole("button", { name: "Launch campaign" }),
      ]) {
        await page.keyboard.press("Tab");
        await expect(target).toBeFocused();
        await expect
          .poll(() =>
            target.evaluate(e => {
              const r = e.getBoundingClientRect();
              const nav = document
                .querySelector(".mobile-nav")
                .getBoundingClientRect();
              return r.top >= 0 && r.bottom <= nav.top;
            })
          )
          .toBe(true);
      }
    });
    await test("Human-readable sequence names and complete labels", async () => {
      const options = await page
        .getByLabel("Follow-up sequence")
        .locator("option")
        .allTextContents();
      expect(options).toContain(
        fixture.ws.sequences.find(s => s.purpose === "reactivation").name
      );
    });
    await test("Launch pending, duplicate guard and retained inline error", async () => {
      let count = 0;
      await page.route("**/api/v1/campaigns", async route => {
        count++;
        await new Promise(r => setTimeout(r, 600));
        await route.fulfill({
          status: 503,
          json: { error: { message: "Campaign test unavailable. Try again." } },
        });
      });
      const name = page.getByLabel("Campaign name"),
        launch = page.getByRole("button", { name: "Launch campaign" });
      await name.fill("UI audit retained draft");
      await launch.click();
      await expect(launch).toBeDisabled();
      await expect(launch).toHaveAttribute("aria-busy", "true");
      await page.locator(".ops-campaign-form").evaluate(e => e.requestSubmit());
      await expect(
        page.locator('.ops-campaign-form [role="alert"]')
      ).toContainText("Campaign test unavailable");
      expect(count).toBe(1);
      await expect(name).toHaveValue("UI audit retained draft");
      await expect(launch).toBeEnabled();
    });
    await context.close();
    const emptyContext = await contextFor("empty", 360, "dark"),
      emptyPage = await emptyContext.newPage();
    await navigate(emptyPage);
    await test("Empty Campaigns prevents launch and offers recovery", async () => {
      await expect(
        emptyPage.getByRole("button", { name: "Launch campaign" })
      ).toBeDisabled();
      await expect(
        emptyPage.getByRole("button", { name: "View customers" })
      ).toBeVisible();
      await expect(
        emptyPage.getByText("No campaigns yet", { exact: true })
      ).toBeVisible();
      await emptyPage.getByRole("button", { name: "Build a campaign" }).click();
      await expect(emptyPage.getByLabel("Campaign name")).toBeFocused();
      await emptyPage.getByRole("button", { name: "View customers" }).click();
      await expect(emptyPage).toHaveURL(/\/app\/customers$/);
    });
    await emptyContext.close();
    const loadingContext = await contextFor("seeded", 1280, "dark"),
      loadingPage = await loadingContext.newPage();
    let allowData;
    const dataGate = new Promise(r => (allowData = r));
    await loadingPage.route("**/api/v1/workspace", async route => {
      await dataGate;
      await route.fulfill({ json: fixture.ws });
    });
    await test("Real pending query exposes a content skeleton", async () => {
      await loadingPage.goto(origin + "/app/campaigns", {
        waitUntil: "domcontentloaded",
      });
      await expect(
        loadingPage
          .locator('.loading-view[role="status"]')
          .filter({ visible: true })
          .first()
      ).toBeVisible();
      await expect(
        loadingPage
          .locator('.loading-view[role="status"]')
          .filter({ visible: true })
          .first()
      ).toHaveAttribute("data-loading-variant", "campaigns");
      await loadingPage.screenshot({
        path: `${output}/loading-1280-dark.png`,
        fullPage: true,
      });
      allowData();
      await expect(
        loadingPage.getByRole("heading", { name: "Campaigns", exact: true })
      ).toBeVisible();
    });
    allowData();
    await loadingContext.close();
    const errorContext = await contextFor("seeded", 360, "light"),
      errorPage = await errorContext.newPage();
    let failData = true;
    await errorPage.route("**/api/v1/workspace", async route =>
      route.fulfill(
        failData
          ? {
              status: 503,
              json: { error: { message: "Temporary test outage" } },
            }
          : { json: fixture.ws }
      )
    );
    await test("Fetch error recovers through Try again", async () => {
      await errorPage.goto(origin + "/app/campaigns", {
        waitUntil: "networkidle",
      });
      await expect(
        errorPage.getByRole("button", { name: "Try again" })
      ).toBeVisible();
      await errorPage.screenshot({
        path: `${output}/error-360-light.png`,
        fullPage: true,
      });
      failData = false;
      await errorPage.getByRole("button", { name: "Try again" }).click();
      await expect(
        errorPage.getByRole("heading", { name: "Campaigns", exact: true })
      ).toBeVisible();
    });
    await errorContext.close();
  }
} finally {
  await browser.close();
}
const failed = results.filter(
  r => r.error || r.errors.length || r.faults?.length || r.violations?.length
).length;
const receipt = {
  generatedAt: new Date().toISOString(),
  phase,
  sourceCheckpoint:
    phase === "before"
      ? "0b3ecb7c2aa4faeb8bd875b256da5462296caeb8"
      : "Campaigns working tree after repair",
  fixtureBoundary:
    "Same saved fictional workspace snapshot in isolated browser contexts; API mutations intercepted or blocked, no campaign launched or database reset.",
  views: results.length,
  failed,
  results,
  interactions,
};
await fs.writeFile(
  `${output}/results.json`,
  JSON.stringify(receipt, null, 2) + "\n"
);
console.log(
  JSON.stringify({ phase, views: results.length, failed, interactions })
);
process.exitCode =
  phase === "after" && (failed || interactions.some(r => !r.passed)) ? 1 : 0;
