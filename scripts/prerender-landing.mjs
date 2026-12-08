import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
const origin = process.env.TEST_BASE_URL || "http://localhost:3000";
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox"],
});
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await context.addInitScript(() => localStorage.setItem("theme", "light"));
  const page = await context.newPage();
  await page.goto(origin + "/", { waitUntil: "networkidle", timeout: 60000 });
  await page.getByRole("heading", { level: 1 }).waitFor();
  const html = await page.locator("#root").innerHTML();
  if (!html.includes("Win back") || html.includes("error-boundary"))
    throw new Error("Not valid public landing content");
  await fs.writeFile(
    "server/landingSnapshot.ts",
    "// Generated from the anonymous public landing route by scripts/prerender-landing.mjs.\nexport const landingSnapshot = " +
      JSON.stringify(html) +
      ";\n"
  );
  console.log(`Saved public-only landing HTML (${html.length} characters)`);
} finally {
  await browser.close();
}
