import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
const origin = process.env.TEST_BASE_URL || "http://localhost:3000";
const output = "docs/screenshots";
await fs.mkdir(output, { recursive: true });
const state = JSON.parse(
  await fs.readFile("/tmp/kaayaka-audit-auth.json", "utf8")
);
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox"],
});
try {
  const context = await browser.newContext({
    storageState: state,
    viewport: { width: 1440, height: 1100 },
  });
  await context.addInitScript(() => localStorage.setItem("theme", "light"));
  const page = await context.newPage();
  const wsResponse = await context.request.get(origin + "/api/v1/workspace");
  if (!wsResponse.ok()) throw new Error("Audit session expired");
  const ws = await wsResponse.json();
  const booked = ws.estimates.find(
    e =>
      e.events.some(v => v.type === "reply_received") &&
      e.events.some(v => v.type === "visit_booked") &&
      ws.visits.some(
        v =>
          v.estimateId === e.id &&
          new Intl.DateTimeFormat("en", {
            timeZone: "Asia/Kolkata",
            weekday: "long",
          }).format(new Date(v.startsAt)) === "Saturday"
      )
  );
  if (!booked)
    throw new Error(
      "No persisted customer reply and visit booking: screenshot gate failed"
    );
  for (const [route, name, selector] of [
    ["/app", "dashboard-recovered-revenue", ".metric-featured .metric-value"],
    ["/app/estimates", "estimates-board", ".pipeline-board"],
    [`/app/estimates/${booked.id}`, "estimate-reply-booked", ".timeline-event"],
    ["/app/analytics", "analytics", ".page-heading h1"],
  ]) {
    await page.goto(origin + route, { waitUntil: "networkidle" });
    await page.locator(selector).first().waitFor({ timeout: 60000 });
    if (
      route === "/app/estimates" &&
      (await page.getByRole("button", { name: /board/i }).count())
    )
      await page.getByRole("button", { name: /board/i }).first().click();
    if (["/app", "/app/analytics"].includes(route)) {
      await page.locator(".recharts-bar-rectangle path").first().waitFor();
    }
    await page.waitForTimeout(500);
    await page.screenshot({
      path: `${output}/${name}.png`,
      fullPage: true,
      animations: "disabled",
    });
    console.log(name, route);
  }
  const minted = await context.request.post(
    `${origin}/api/v1/estimates/${booked.id}/public-link`,
    { headers: { "X-Requested-With": "XMLHttpRequest" }, data: {} }
  );
  if (!minted.ok()) throw new Error(`Public link ${minted.status()}`);
  const token = (await minted.json()).token;
  const anonymous = await browser.newContext({
    viewport: { width: 1000, height: 1100 },
  });
  const quote = await anonymous.newPage();
  await quote.goto(`${origin}/q/${token}`, { waitUntil: "networkidle" });
  await quote.getByLabel("Language", { exact: true }).selectOption("kn");
  await quote
    .getByRole("button", { name: "ಅಂದಾಜನ್ನು ಒಪ್ಪಿಕೊಳ್ಳಿ", exact: true })
    .waitFor({ timeout: 30000 });
  await quote.waitForTimeout(500);
  await quote.screenshot({
    path: `${output}/public-estimate-kannada.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 360, height: 1000 });
  await page.goto(origin + "/app", { waitUntil: "networkidle" });
  await page
    .locator(".metric-featured .metric-value")
    .waitFor({ timeout: 60000 });
  await page.screenshot({
    path: `${output}/dashboard-mobile.png`,
    fullPage: true,
  });
  console.log("public-estimate-kannada, dashboard-mobile");
  await context.close();
  await anonymous.close();
} finally {
  await browser.close();
}
