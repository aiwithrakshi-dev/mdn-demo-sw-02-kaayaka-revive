import { chromium } from "@playwright/test";
import fs from "node:fs/promises";

const origin = process.env.TEST_BASE_URL || "http://localhost:3000";
const phase = process.argv.includes("--after") ? "after" : "before";
const root = `docs/ui-audit/${phase}`;
await fs.mkdir(root, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const statePath = "/tmp/kaayaka-audit-auth.json";
const auth = await browser.newContext({ storageState: statePath });
try {
  const response = await auth.request.get(`${origin}/api/v1/workspace`);
  if (!response.ok())
    throw new Error(
      `Stored demo session unavailable (${response.status()}); no repeated sign-in attempts made.`
    );
  const ws = await response.json();
  if (!ws.estimates?.length)
    throw new Error("Expected populated fictional demo workspace.");
  const estimate =
    ws.estimates.find(e => e.status === "won") || ws.estimates[0];
  const views = [
    ["dashboard", "/app", 1280],
    ["estimates", "/app/estimates", 1280],
    ["estimate-detail", `/app/estimates/${estimate.id}`, 360],
    ["inbox", "/app/inbox", 1280],
    ["schedule", "/app/schedule", 360],
    ["customers", "/app/customers", 1280],
    ["sequences", "/app/sequences", 1280],
    ["imports", "/app/imports", 360],
    ["settings-business", "/app/settings/business", 1280],
    ["login", "/login", 360],
  ];
  const page = await auth.newPage();
  await page.addInitScript(() => localStorage.setItem("theme", "light"));
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(`${origin}/app`, { waitUntil: "networkidle" });
  await page
    .locator(".metric-featured .metric-value")
    .waitFor({ timeout: 60000 });
  const results = [];
  for (const [name, path, width] of views) {
    let current = page;
    let guest;
    if (name === "login") {
      guest = await browser.newContext({ viewport: { width, height: 1000 } });
      current = await guest.newPage();
      await current.goto(origin + path, { waitUntil: "networkidle" });
    } else {
      await current.setViewportSize({ width, height: 1000 });
      await current.goto(origin + path, { waitUntil: "networkidle" });
    }
    await current.locator("h1").first().waitFor({ timeout: 60000 });
    await current
      .locator(".loading-view")
      .first()
      .waitFor({ state: "hidden", timeout: 60000 });
    await current.evaluate(() => document.fonts.ready);
    await current.waitForTimeout(350);
    if (await current.locator(".error-boundary").count())
      throw new Error(`${name}: error boundary`);
    const heading = await current.locator("h1").first().innerText();
    const expected = {
      dashboard: "Good",
      estimates: "Your next jobs",
      "estimate-detail": estimate.title,
      inbox: "Every conversation",
      schedule: "Good work starts",
      customers: "Customers",
      sequences: "Sequences",
      imports: "Imports",
      "settings-business": "Settings",
      login: "Get back",
    };
    if (!heading.includes(expected[name]))
      throw new Error(`${name}: wrong capture heading ${heading}`);
    await current.screenshot({
      path: `${root}/${name}-${width}.png`,
      fullPage: true,
      animations: "disabled",
    });
    results.push({
      name,
      path,
      width,
      heading,
      file: `${root}/${name}-${width}.png`,
    });
    console.log(`${phase}: ${name} ${width}px captured`);
    if (guest) await guest.close();
  }
  await fs.writeFile(
    `${root}/captures.json`,
    JSON.stringify(
      { phase, generatedAt: new Date().toISOString(), results },
      null,
      2
    ) + "\n"
  );
} finally {
  await auth.close();
  await browser.close();
}
