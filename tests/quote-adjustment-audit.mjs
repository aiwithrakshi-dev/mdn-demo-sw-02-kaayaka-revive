import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
const origin = process.env.TEST_BASE_URL || "http://localhost:3000";
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox"],
});
const results = [];
try {
  const owner = await browser.newContext({
    storageState: JSON.parse(
      await fs.readFile("/tmp/kaayaka-audit-auth.json", "utf8")
    ),
  });
  const response = await owner.request.get(origin + "/api/v1/workspace");
  if (!response.ok()) throw new Error("Audit session expired");
  const workspace = await response.json();
  const estimate = workspace.estimates.find(
    e =>
      e.status === "won" &&
      e.items?.length &&
      e.amount !== e.items.reduce((sum, item) => sum + item.total, 0)
  );
  if (!estimate)
    throw new Error(
      "No persisted manually adjusted won estimate for regression"
    );
  const minted = await owner.request.post(
    `${origin}/api/v1/estimates/${estimate.id}/public-link`,
    { headers: { "X-Requested-With": "XMLHttpRequest" }, data: {} }
  );
  if (!minted.ok()) throw new Error("Could not mint public regression link");
  const token = (await minted.json()).token;
  await owner.close();
  const cases = ["light", "dark"].flatMap(theme =>
    [360, 768, 1280, 1440, 1920].map(width => ({
      theme,
      width,
      language: "kn",
    }))
  );
  cases.push(
    { theme: "light", width: 360, language: "en" },
    { theme: "light", width: 360, language: "hi" }
  );
  const labels = {
    en: "Recorded amount adjustment",
    kn: "ದಾಖಲಾದ ಮೊತ್ತದ ಹೊಂದಾಣಿಕೆ",
    hi: "दर्ज राशि समायोजन",
  };
  for (const item of cases) {
    const context = await browser.newContext({
      viewport: { width: item.width, height: 1100 },
    });
    await context.addInitScript(
      theme => localStorage.setItem("theme", theme),
      item.theme
    );
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto(`${origin}/q/${token}`, { waitUntil: "networkidle" });
    await page
      .getByLabel("Language", { exact: true })
      .selectOption(item.language);
    await page.getByText(labels[item.language], { exact: true }).waitFor();
    const shown = await page
      .locator(".quote-items .quote-item:not(.quote-item-head) > strong")
      .allTextContents();
    const parseMoney = value => Number(value.replace(/[^\d.-]/g, ""));
    const sum = shown.reduce((value, text) => value + parseMoney(text), 0);
    const total = parseMoney(
      await page.locator(".quote-total strong").innerText()
    );
    if (sum !== total || total !== estimate.amount)
      throw new Error(
        "Displayed items and recorded adjustment must reconcile to the persisted total"
      );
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
    results.push({
      ...item,
      sum,
      total,
      errors,
      overflow,
      violations: axe.violations.map(v => ({ id: v.id, impact: v.impact })),
    });
    if (item.theme === "light" && item.width === 1280 && item.language === "kn")
      await page.screenshot({
        path: "docs/screenshots/public-estimate-kannada.png",
        fullPage: true,
      });
    await context.close();
    console.log(
      item.theme,
      item.width,
      item.language,
      "reconciled",
      axe.violations.length,
      "findings"
    );
  }
} finally {
  await browser.close();
}
const failed = results.filter(
  r => r.errors.length || r.overflow || r.violations.length
);
await fs.writeFile(
  "docs/audit-evidence/quote-adjustment-audit.json",
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      scope:
        "Persisted original items plus explicit recorded final-amount adjustment; no quoted unit price changed",
      results,
    },
    null,
    2
  ) + "\n"
);
console.log(JSON.stringify({ screens: results.length, failed: failed.length }));
process.exitCode = failed.length ? 1 : 0;
