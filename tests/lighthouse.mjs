import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
const output = "docs/lighthouse";
await fs.mkdir(output, { recursive: true });
const log = await fs.open(`${output}/production-server.log`, "w");
const server = spawn("node", ["dist/index.js"], {
  env: { ...process.env, NODE_ENV: "production", PORT: "3001" },
  stdio: ["ignore", log.fd, log.fd],
});
let context;
try {
  let ready = false;
  for (let i = 0; i < 240; i++) {
    try {
      const r = await fetch("http://localhost:3001/api/health");
      if (r.ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise(r => setTimeout(r, 500));
  }
  if (!ready) throw new Error("Production build did not become healthy");
  context = await chromium.launchPersistentContext(
    "/tmp/kaayaka-lighthouse-profile",
    {
      headless: true,
      args: ["--no-sandbox", "--remote-debugging-port=9223"],
    }
  );
  const page = await context.newPage();
  const login = await context.request.post(
    "http://localhost:3001/api/v1/auth/login",
    {
      data: { email: "owner@coolbreeze.demo", password: "Demo@12345" },
      headers: { "X-Requested-With": "XMLHttpRequest" },
    }
  );
  if (!login.ok()) throw new Error(`Login ${login.status()}`);
  for (const [name, path, categories] of [
    ["landing", "/", ["performance", "accessibility", "best-practices", "seo"]],
    ["dashboard", "/app", ["accessibility"]],
  ]) {
    await page.goto("http://localhost:3001" + path, {
      waitUntil: "networkidle",
    });
    if (name === "dashboard" && !page.url().endsWith("/app"))
      throw new Error("Dashboard authentication did not persist");
    const result = await lighthouse("http://localhost:3001" + path, {
      port: 9223,
      output: ["html", "json"],
      logLevel: "error",
      onlyCategories: categories,
      disableStorageReset: true,
      formFactor: "desktop",
      screenEmulation: {
        mobile: false,
        width: 1440,
        height: 1000,
        deviceScaleFactor: 1,
        disabled: false,
      },
    });
    await fs.writeFile(`${output}/${name}.html`, result.report[0]);
    await fs.writeFile(`${output}/${name}.json`, result.report[1]);
    console.log(
      name,
      Object.fromEntries(
        Object.entries(result.lhr.categories).map(([k, v]) => [
          k,
          Math.round(v.score * 100),
        ])
      )
    );
  }
} finally {
  await context?.close();
  server.kill("SIGTERM");
  await log.close();
}
