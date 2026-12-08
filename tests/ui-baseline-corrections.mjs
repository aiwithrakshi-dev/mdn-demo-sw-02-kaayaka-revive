import { createServer } from "vite";
import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
import { execFileSync } from "node:child_process";

const sha = "830dc1a9069eacfd9d9b8d7f52d76cbafaaf1f58";
const baseline = "/tmp/kaayaka-ui-baseline-" + sha.slice(0, 8);
await fs.mkdir(baseline, { recursive: true });
execFileSync("bash", ["-c", `git archive ${sha} | tar -x -C ${baseline}`]);
try {
  await fs.symlink(
    process.cwd() + "/node_modules",
    baseline + "/node_modules",
    "dir"
  );
} catch (error) {
  if (error.code !== "EEXIST") throw error;
}
const server = await createServer({
  configFile: baseline + "/vite.config.ts",
  server: { port: 3001, host: "127.0.0.1", strictPort: true },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const source = await browser.newContext({
  storageState: "/tmp/kaayaka-audit-auth.json",
});
try {
  const ws = await (
    await source.request.get("http://localhost:3000/api/v1/workspace")
  ).json();
  const me = await (
    await source.request.get("http://localhost:3000/api/v1/auth/me")
  ).json();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 1000 },
    reducedMotion: "reduce",
  });
  await context.route("**/api/v1/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() !== "GET")
      return route.abort("blockedbyclient");
    if (path === "/api/v1/workspace") return route.fulfill({ json: ws });
    if (path === "/api/v1/auth/me") return route.fulfill({ json: me });
    return route.fulfill({
      status: 404,
      json: { error: "No baseline fixture" },
    });
  });
  const page = await context.newPage();
  const results = [];
  for (const [name, path, heading] of [
    ["estimates", "/app/estimates", "Your next jobs"],
    ["customers", "/app/customers", "Customers"],
  ]) {
    await page.goto("http://127.0.0.1:3001" + path, {
      waitUntil: "networkidle",
    });
    await page.waitForFunction(
      text => document.querySelector("h1")?.textContent.includes(text),
      heading
    );
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    await page.screenshot({
      path: `docs/ui-audit/before/${name}-1280.png`,
      fullPage: true,
      animations: "disabled",
    });
    results.push({
      name,
      path,
      width: 1280,
      heading: await page.locator("h1").first().innerText(),
    });
    console.log("CORRECTED BASELINE", name);
  }
  await fs.writeFile(
    "docs/ui-audit/before/corrections.json",
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        baselineSha: sha,
        note: "Original two files captured the prior view during a lazy-route swap. Reconstructed from the exact pre-UI checkpoint with a read-only snapshot. No database writes.",
        results,
      },
      null,
      2
    ) + "\n"
  );
  await context.close();
} finally {
  await source.close();
  await browser.close();
  await server.close();
}
