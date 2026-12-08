import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";

const origin = process.env.TEST_BASE_URL || "http://localhost:3000";
const output = "docs/ui-audit/interactions";
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const source = await browser.newContext({
  storageState: "/tmp/kaayaka-audit-auth.json",
});
const ws = await (
  await source.request.get(origin + "/api/v1/workspace")
).json();
const me = await (await source.request.get(origin + "/api/v1/auth/me")).json();
const state = await source.storageState();
const results = [];
const errors = [];
async function record(name, fn) {
  try {
    await fn();
    results.push({ name, passed: true });
    console.log("PASS", name);
  } catch (error) {
    results.push({ name, passed: false, error: String(error) });
    console.log("FAIL", name, String(error));
    mode = "ready";
    pendingGet?.();
    pendingMutation?.();
    await page.keyboard.press("Escape");
  }
}
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1280, height: 1000 },
  reducedMotion: "no-preference",
});
let mode = "ready";
let pendingGet;
let pendingMutation;
let mutations = 0;
await context.route("**/api/v1/**", async route => {
  const request = route.request(),
    path = new URL(request.url()).pathname;
  if (path === "/api/v1/auth/me") return route.fulfill({ json: me });
  if (request.method() !== "GET") {
    mutations++;
    if (mode === "consent-pending")
      await new Promise(resolve => {
        pendingMutation = resolve;
      });
    return route.fulfill({
      status: 503,
      json: { error: "Simulated audit failure. Saved consent is unchanged." },
    });
  }
  if (path === "/api/v1/workspace") {
    if (mode === "hold" || mode === "refresh")
      await new Promise(resolve => {
        pendingGet = resolve;
      });
    if (mode === "error")
      return route.fulfill({
        status: 503,
        json: { error: "Simulated offline state" },
      });
    return route.fulfill({ json: ws });
  }
  return route.continue();
});
const page = await context.newPage();
page.on("pageerror", error => errors.push(error.message));
page.on("console", message => {
  if (
    message.type() === "error" &&
    !message.text().includes("503 (Service Unavailable)")
  )
    errors.push(message.text());
});
const navigate = async path => {
  await page.evaluate(path => {
    history.pushState({}, "", path);
    dispatchEvent(new PopStateEvent("popstate"));
  }, path);
  await page.locator("h1").first().waitFor();
  await page.waitForTimeout(350);
};
try {
  await page.goto(origin + "/app", { waitUntil: "networkidle" });
  await expect(page.locator(".metric-featured .metric-value")).toBeVisible();
  await record("protected routes have exactly one motion owner", async () => {
    await expect(page.locator("[data-motion-surface]")).toHaveCount(1);
  });
  await record(
    "normal-motion repeated navigation cleans up without a boundary",
    async () => {
      for (let i = 0; i < 3; i++)
        for (const path of ["/app/customers", "/app/estimates", "/app"])
          await navigate(path);
      await expect(page.locator(".error-boundary")).toHaveCount(0);
      expect(errors).toEqual([]);
      await expect
        .poll(() =>
          page.evaluate(() => {
            const e = document.querySelector(".page-heading");
            return e
              ? {
                  opacity: getComputedStyle(e).opacity,
                  transform: getComputedStyle(e).transform,
                }
              : null;
          })
        )
        .toEqual({ opacity: "1", transform: "none" });
    }
  );
  await record("desktop sidebar collapses and expands", async () => {
    await page
      .getByRole("button", { name: "Collapse sidebar", exact: true })
      .click();
    await expect(page.locator(".app-shell")).toHaveClass(/sidebar-collapsed/);
    await page
      .getByRole("button", { name: "Expand sidebar", exact: true })
      .click();
    await expect(page.locator(".app-shell")).not.toHaveClass(
      /sidebar-collapsed/
    );
  });
  await record(
    "command search keyboard open, empty results, clear and Escape",
    async () => {
      await page.keyboard.press("Control+k");
      const dialog = page.getByRole("dialog", {
        name: "Search your workspace",
      });
      await expect(dialog).toBeVisible();
      await dialog.getByRole("textbox").fill("no-such-customer-qa-123456");
      await expect(
        dialog.getByText("No estimates or customers found")
      ).toBeVisible();
      await dialog.locator(".command-empty .text-link").click();
      await expect(dialog.getByRole("textbox")).toHaveValue("");
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    }
  );
  await record(
    "mobile navigation traps focus and Escape returns focus",
    async () => {
      await page.setViewportSize({ width: 360, height: 1000 });
      const opener = page.getByRole("button", {
        name: "Open navigation",
        exact: true,
      });
      await opener.click();
      const dialog = page.getByRole("dialog", { name: "Workspace navigation" });
      await expect(dialog).toBeVisible();
      await expect(page.locator(".app-main")).toHaveAttribute("inert", "");
      await dialog.getByRole("link", { name: "Kaayaka Revive home" }).focus();
      await page.keyboard.press("Shift+Tab");
      expect(
        await dialog.evaluate(e => e.contains(document.activeElement))
      ).toBe(true);
      await page.keyboard.press("Tab");
      await expect(
        dialog.getByRole("link", { name: "Kaayaka Revive home" })
      ).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(opener).toBeFocused();
      await expect(page.locator(".sidebar")).toHaveAttribute("inert", "");
    }
  );
  await record(
    "mobile table scroll stays within its region and text buttons fit",
    async () => {
      await navigate("/app/estimates?view=table");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
      const region = page.locator(".table-wrap");
      expect(
        await region.evaluate(e => {
          e.scrollLeft = 250;
          return e.scrollWidth > e.clientWidth && e.scrollLeft > 0;
        })
      ).toBe(true);
      expect(
        await page
          .locator(".btn")
          .evaluateAll(es =>
            es
              .filter(
                e =>
                  e.getClientRects().length && e.scrollWidth > e.clientWidth + 1
              )
              .map(e => e.textContent)
          )
      ).toEqual([]);
    }
  );
  await record(
    "invalid settings redirects before a mismatched form is shown",
    async () => {
      await navigate("/app/settings/invalid-audit-section");
      await expect(page).toHaveURL(/\/app\/settings\/business$/);
      await expect(
        page.getByRole("heading", { name: "Settings", exact: true })
      ).toBeVisible();
    }
  );
  await record(
    "consent has pending feedback, duplicate protection and inline recovery",
    async () => {
      await navigate(`/app/customers/${ws.customers[0].id}`);
      mode = "consent-pending";
      const button = page.getByRole("button", {
        name: /Allow follow-ups|Opt out follow-ups/,
      });
      await button.click();
      await expect(button).toBeDisabled();
      await expect(button).toHaveAttribute("aria-busy", "true");
      expect(mutations).toBe(1);
      mode = "ready";
      pendingMutation();
      await expect(
        page.getByRole("alert").filter({ hasText: "Could not update consent" })
      ).toBeVisible();
      await expect(button).toBeEnabled();
    }
  );
  await record(
    "activity refresh retains content and marks its button busy",
    async () => {
      await navigate("/app/activity");
      mode = "refresh";
      const button = page.getByRole("button", { name: "Refresh", exact: true });
      await button.click();
      await expect(button).toBeDisabled();
      await expect(button).toHaveAttribute("aria-busy", "true");
      await expect(
        page.getByRole("heading", { name: "Activity", exact: true })
      ).toBeVisible();
      mode = "ready";
      pendingGet();
      await expect(button).toBeEnabled();
    }
  );
  await record(
    "route skeleton announces once and reduced motion stops shimmer",
    async () => {
      mode = "hold";
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.reload({ waitUntil: "domcontentloaded" });
      const skeleton = page
        .locator('[data-loading-variant="activity"]:visible')
        .first();
      await expect(skeleton).toBeVisible();
      await expect(skeleton.locator('[aria-hidden="true"]')).toHaveCount(1);
      await expect
        .poll(() =>
          page.evaluate(() => {
            const e = document.querySelector(
              '[data-loading-variant="activity"] .skeleton'
            );
            return e ? getComputedStyle(e, "::after").animationName : null;
          })
        )
        .toBe("none");
      await page.screenshot({
        path: output + "/activity-loading-360.png",
        fullPage: true,
      });
      mode = "ready";
      pendingGet();
      await expect(page.locator(".loading-view:visible")).toHaveCount(0);
      await expect(
        page.getByRole("heading", { name: "Activity", exact: true })
      ).toBeVisible();
    }
  );
  await record(
    "failed workspace loads show retry and recover without clearing saved data",
    async () => {
      mode = "error";
      await page.reload({ waitUntil: "networkidle" });
      const retry = page.getByRole("button", { name: /Try again|Retry/ });
      await expect(retry).toBeVisible({ timeout: 15000 });
      await page.screenshot({
        path: output + "/workspace-error-360.png",
        fullPage: true,
      });
      mode = "ready";
      await retry.click();
      await expect(
        page.getByRole("heading", { name: "Activity", exact: true })
      ).toBeVisible();
    }
  );
  await record(
    "reduced-motion toggle and normal-motion re-entry stay visible",
    async () => {
      await navigate("/app");
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.waitForTimeout(400);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await navigate("/app/estimates");
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await navigate("/app");
      await expect(page.locator(".error-boundary")).toHaveCount(0);
      expect(errors).toEqual([]);
    }
  );
} finally {
  pendingGet?.();
  pendingMutation?.();
  await context.close();
  await source.close();
  await browser.close();
  await fs.writeFile(
    output + "/results.json",
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        note: "All mutations intercepted and return synthetic failure; no test form writes to the shared database.",
        results,
        errors,
      },
      null,
      2
    ) + "\n"
  );
}
process.exitCode = results.some(r => !r.passed) || errors.length ? 1 : 0;
