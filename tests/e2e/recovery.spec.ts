import { test, expect } from "@playwright/test";
const headers = { "X-Requested-With": "XMLHttpRequest" };
let estimate: { id: string; publicToken: string };

test.describe.serial("Revenue recovery demo", () => {
  test.setTimeout(90000);
  test.use({ actionTimeout: 20000 });
  let sessionCookies: Awaited<
    ReturnType<import("@playwright/test").BrowserContext["cookies"]>
  >;
  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const login = await context.request.post(
      (process.env.TEST_BASE_URL || "http://localhost:3000") +
        "/api/v1/auth/login",
      {
        data: { email: "owner@coolbreeze.demo", password: "Demo@12345" },
        headers,
      }
    );
    expect(login.status()).toBe(200);
    sessionCookies = await context.cookies();
    await context.close();
  });
  test.beforeEach(async ({ page }) => {
    await page.context().addCookies(sessionCookies);
  });

  test("demo chip fills only, and sign-in opens the seeded dashboard", async ({
    page,
  }) => {
    await page.context().clearCookies();
    await page.goto("/login");
    await page.getByRole("button", { name: "AC owner", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Work email" })).toHaveValue(
      "owner@coolbreeze.demo"
    );
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole("button", { name: /Sign in|Log in/ }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(
      page.getByText("Recovered this month", { exact: true }).first()
    ).toBeVisible({ timeout: 30000 });
    await expect(page.locator(".metric-featured .metric-value")).not.toHaveText(
      "₹0"
    );
  });

  test("create an estimate using the actual form", async ({ page }) => {
    await page.goto("/app/estimates?new=1");
    await page
      .getByLabel("Customer name", { exact: true })
      .fill("Nandini Rao — browser test");
    await page
      .getByLabel("Mobile number", { exact: true })
      .fill(`+91900001${String(Date.now()).slice(-4)}`);
    await page
      .getByLabel("What’s the work?", { exact: true })
      .fill("Split AC installation — browser test");
    await page.getByLabel("Estimate amount (₹)", { exact: true }).fill("78500");
    await page.getByLabel("Site area", { exact: true }).fill("Indiranagar");
    await page
      .getByRole("button", { name: "Create estimate", exact: true })
      .click();
    await expect(page).toHaveURL(/\/app\/estimates\/[^/]+$/);
    await expect(
      page.getByRole("heading", {
        name: "Split AC installation — browser test",
        exact: true,
      })
    ).toBeVisible({ timeout: 30000 });
    const id = page.url().split("/").at(-1)!;
    const workspace = await (
      await page.request.get("/api/v1/workspace")
    ).json();
    estimate = workspace.estimates.find((e: { id: string }) => e.id === id);
    const link = await page.request.post(
      `/api/v1/estimates/${id}/public-link`,
      { headers, data: {} }
    );
    expect(link.status()).toBe(200);
    estimate.publicToken = (await link.json()).token;
    expect(estimate.publicToken).toBeTruthy();
  });

  test("simulated Saturday reply creates a visit and timeline entries", async ({
    page,
  }) => {
    await page.goto(`/app/estimates/${estimate.id}`);
    await page
      .getByRole("button", { name: "Simulate customer reply", exact: true })
      .click();
    await page
      .getByLabel("Customer’s reply")
      .fill("Yes, come on Saturday morning");
    await page
      .getByRole("button", { name: "Send simulated reply", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 30000 });
    await expect(
      page.locator(".detail-title").getByText("Visit booked", { exact: true })
    ).toBeVisible({ timeout: 30000 });
    await expect(
      page
        .locator(".timeline-event")
        .filter({ hasText: "Reply received" })
        .first()
    ).toBeVisible({ timeout: 30000 });
    await expect(
      page
        .locator(".timeline-event")
        .filter({ hasText: "Visit booked" })
        .first()
    ).toBeVisible({ timeout: 30000 });
    const afterBooking = await (
      await page.request.get("/api/v1/workspace")
    ).json();
    const visit = afterBooking.visits.find(
      (item: { estimateId: string }) => item.estimateId === estimate.id
    );
    expect(visit).toBeTruthy();
    const starts = new Date(visit.startsAt);
    expect(
      new Intl.DateTimeFormat("en", {
        timeZone: "Asia/Kolkata",
        weekday: "long",
      }).format(starts)
    ).toBe("Saturday");
    const hour = Number(
      new Intl.DateTimeFormat("en", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        hourCycle: "h23",
      }).format(starts)
    );
    expect(hour).toBeGreaterThanOrEqual(9);
    expect(hour).toBeLessThan(12);
    await page.screenshot({
      path: "docs/screenshots/estimate-reply-booked.png",
      fullPage: true,
    });
  });

  test("public quote works without a session and supports Kannada", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1000, height: 1100 },
    });
    const page = await context.newPage();
    await page.goto(
      `${process.env.TEST_BASE_URL || "http://localhost:3000"}/q/${estimate.publicToken}`
    );
    await expect(
      page.getByText("CoolBreeze AC Services", { exact: true }).first()
    ).toBeVisible({ timeout: 30000 });
    await page.getByLabel("Language", { exact: true }).selectOption("kn");
    await expect(
      page.getByRole("button", { name: "ಅಂದಾಜನ್ನು ಒಪ್ಪಿಕೊಳ್ಳಿ", exact: true })
    ).toBeVisible({ timeout: 30000 });
    await page.screenshot({
      path: "docs/screenshots/public-estimate-kannada.png",
      fullPage: true,
    });
    await context.close();
  });

  test("win amount is reflected consistently in workspace records", async ({
    page,
  }) => {
    await page.goto(`/app/estimates/${estimate.id}`);
    await page
      .getByRole("button", { name: "Mark as won", exact: true })
      .first()
      .click();
    await page.getByLabel("Won amount (₹)", { exact: true }).fill("76500");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Mark as won", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 30000 });
    await expect(
      page.locator(".detail-title").getByText("Won", { exact: true })
    ).toBeVisible({ timeout: 30000 });
    const workspace = await (
      await page.request.get("/api/v1/workspace")
    ).json();
    const record = workspace.estimates.find(
      (e: { id: string }) => e.id === estimate.id
    );
    expect(record.amount).toBe(76500);
    expect(record.attributionReason).toBeTruthy();
    const sum = workspace.estimates
      .filter((e: { attributed: boolean }) => e.attributed)
      .reduce((n: number, e: { amount: number }) => n + e.amount, 0);
    expect(workspace.metrics.recoveredRevenue).toBe(sum);
  });

  test("mixed CSV imports valid rows and offers row errors", async ({
    page,
  }) => {
    await page.goto("/app/imports");
    const phone = `+91900001${String(Date.now()).slice(-4)}`;
    await page.locator('input[type="file"]').setInputFiles({
      name: "browser-mixed.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        `customer_name,phone,title,amount,area\nಕಾವ್ಯ browser,${phone},AC repair,12500,North\nInvalid contact,123,AC repair,100,South\nMissing phone,,AC repair,200,East\n`
      ),
    });
    await page
      .getByRole("button", { name: "Review rows", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Confirm import", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Import estimates", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Import completed", exact: true })
    ).toBeVisible({ timeout: 45000 });
    await expect(
      page.getByText(
        "1 estimates created · 0 updated · 0 skipped · 2 invalid rows"
      )
    ).toBeVisible();
    const downloaded = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Download row errors", exact: true })
      .click();
    expect((await downloaded).suggestedFilename()).toBe(
      "kaayaka-import-errors.csv"
    );
  });

  test("public acceptance records intent without payment", async ({
    page,
    browser,
  }) => {
    const created = await page.request.post("/api/v1/estimates", {
      headers,
      data: {
        customerName: "Public acceptance browser",
        phone: `+91900001${String(Date.now()).slice(-4)}`,
        title: "Acceptance scope test",
        amount: 18500,
        area: "Central",
        language: "en",
        jobType: "installation",
      },
    });
    expect(created.status()).toBe(201);
    const record = await created.json();
    const minted = await page.request.post(
      `/api/v1/estimates/${record.id}/public-link`,
      { headers, data: {} }
    );
    const token = (await minted.json()).token;
    const anonymous = await browser.newContext();
    const quote = await anonymous.newPage();
    await quote.goto(
      `${process.env.TEST_BASE_URL || "http://localhost:3000"}/q/${token}`
    );
    await quote
      .getByRole("button", { name: "Accept estimate", exact: true })
      .first()
      .click();
    await quote
      .getByLabel("Your name", { exact: true })
      .fill("Public acceptance browser");
    await quote
      .getByRole("checkbox", {
        name: "I agree to the scope described above.",
        exact: true,
      })
      .check();
    await quote
      .getByRole("dialog")
      .getByRole("button", { name: "Accept estimate", exact: true })
      .click();
    await expect(quote.getByRole("dialog")).toBeHidden({ timeout: 30000 });
    const ws = await (await page.request.get("/api/v1/workspace")).json();
    expect(
      ws.estimates.find((e: { id: string }) => e.id === record.id).status
    ).toBe("won");
    expect(await quote.getByText(/pay now|checkout|card number/i).count()).toBe(
      0
    );
    await anonymous.close();
  });

  test("fresh signup can import onboarding samples", async ({ page }) => {
    const email = `onboarding-${Date.now()}@workspace.demo`;
    const signup = await page.request.post("/api/v1/auth/signup", {
      headers,
      data: {
        name: "New workspace browser",
        email,
        password: "BrowserTest@19485",
        businessName: "Browser Solar Workspace",
        type: "solar",
        phone: "+919000010019",
      },
    });
    expect(signup.status(), await signup.text()).toBe(201);
    await page.goto("/app/onboarding");
    await page
      .getByRole("button", { name: "Import sample estimates", exact: true })
      .click();
    await expect(page).toHaveURL(/\/app$/, { timeout: 45000 });
    const ws = await (await page.request.get("/api/v1/workspace")).json();
    expect(ws.estimates.length).toBe(2);
    expect(ws.sequences.length).toBeGreaterThanOrEqual(5);
  });
});
