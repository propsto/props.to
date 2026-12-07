import { test, expect } from "@playwright/test";
import { signInByPassword } from "../../auth/utils/auth-methods";

// Track JavaScript errors to catch client-side issues early
let jsErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  jsErrors = [];
  // Only capture actual JavaScript errors, not network/resource errors
  page.on("pageerror", error => {
    jsErrors.push(error.message);
  });
});

test.afterEach(async ({}, testInfo) => {
  // Only fail on errors if the test itself passed (to avoid masking the real failure)
  if (testInfo.status === "passed" && jsErrors.length > 0) {
    throw new Error(`Client-side errors detected:\n${jsErrors.join("\n")}`);
  }
  // Log errors even if test failed (for debugging)
  if (jsErrors.length > 0) {
    console.log("JS errors during test:", jsErrors);
  }
});

test.describe("Feedback Links", () => {
  test("should display links page when authenticated", async ({
    page,
    baseURL,
  }) => {
    await page.goto(`${baseURL}/links`);
    await page.waitForLoadState("networkidle");

    // Verify the heading is visible (not just in RSC payload)
    // This will fail if session is not working
    await expect(
      page.getByRole("heading", { name: /feedback links/i }),
    ).toBeVisible({ timeout: 15000 });
  });

  test("should navigate to create link page", async ({ page, baseURL }) => {
    await page.goto(`${baseURL}/links`);
    await page.waitForLoadState("networkidle");

    // Wait for page to render authenticated content
    await expect(
      page.getByRole("heading", { name: /feedback links/i }),
    ).toBeVisible({ timeout: 15000 });

    // Click create link button
    await page
      .getByRole("link", { name: /create link/i })
      .first()
      .click();

    // Verify we're on the create page with visible heading
    await expect(page).toHaveURL(/\/links\/new/);
    await expect(
      page.getByRole("heading", { name: /create feedback link/i }),
    ).toBeVisible({ timeout: 15000 });
  });

  test("should create a new feedback link", async ({ page, baseURL }) => {
    const uniqueSlug = `e2e-test-${Date.now()}`;
    await page.goto(`${baseURL}/links/new`);
    await page.waitForLoadState("networkidle");

    // Wait for form to load
    await expect(
      page.getByRole("heading", { name: /create feedback link/i }),
    ).toBeVisible({ timeout: 15000 });

    // Fill out the form
    await page.getByLabel(/link name/i).fill("E2E Test Link");
    await page.getByLabel(/url slug/i).fill(uniqueSlug);

    // Wait for slug availability check to complete (shows checkmark or X)
    await expect(page.locator(".text-green-500, .text-red-500")).toBeVisible({
      timeout: 5000,
    });

    // Select template using label association
    // The Template label is followed by a combobox trigger
    const templateSection = page.locator("text=Template").locator("..");
    await templateSection.getByRole("combobox").click();

    // Wait for options to appear and select first template
    const templateOption = page.getByRole("option").first();
    await expect(templateOption).toBeVisible({ timeout: 5000 });
    console.log("Template option found:", await templateOption.textContent());
    await templateOption.click();

    // Small delay to ensure the value is set
    await page.waitForTimeout(500);

    // Submit the form
    const submitButton = page.getByRole("button", { name: /create link/i });
    await expect(submitButton).toBeEnabled({ timeout: 5000 });
    await submitButton.click();

    // Wait for navigation or stay on page with error
    try {
      await page.waitForURL(/\/links$/, { timeout: 20000 });
    } catch (error) {
      // If timeout, log the current state for debugging
      const currentUrl = page.url();
      const errorText = await page
        .locator(".text-destructive")
        .textContent()
        .catch(() => "No error shown");
      console.log("Current URL:", currentUrl);
      console.log("Error text:", errorText);
      throw error;
    }

    // Verify a link appears
    await expect(page.getByText("E2E Test Link").first()).toBeVisible({
      timeout: 15000,
    });
  });

  test("should display created feedback link with correct details", async ({
    page,
    baseURL,
  }) => {
    // Create a link with a unique name and slug
    const timestamp = Date.now();
    const uniqueName = `Test Link ${timestamp}`;
    const uniqueSlug = `test-link-${timestamp}`;
    await page.goto(`${baseURL}/links/new`);
    await page.waitForLoadState("networkidle");

    // Wait for form to load
    await expect(
      page.getByRole("heading", { name: /create feedback link/i }),
    ).toBeVisible({ timeout: 15000 });

    await page.getByLabel(/link name/i).fill(uniqueName);
    await page.getByLabel(/url slug/i).fill(uniqueSlug);

    // Wait for slug availability check to complete
    await expect(page.locator(".text-green-500, .text-red-500")).toBeVisible({
      timeout: 5000,
    });

    // Select template using label association
    const templateSection = page.locator("text=Template").locator("..");
    await templateSection.getByRole("combobox").click();

    // Wait for options to appear and select first template
    const templateOption = page.getByRole("option").first();
    await expect(templateOption).toBeVisible({ timeout: 5000 });
    await templateOption.click();

    // Small delay to ensure the value is set
    await page.waitForTimeout(500);

    const submitButton = page.getByRole("button", { name: /create link/i });
    await expect(submitButton).toBeEnabled({ timeout: 5000 });
    await submitButton.click();

    // Wait for navigation or stay on page with error
    try {
      await page.waitForURL(/\/links$/, { timeout: 30000 });
    } catch (error) {
      // If timeout, log the current state for debugging
      const currentUrl = page.url();
      const errorText = await page
        .locator(".text-destructive")
        .textContent()
        .catch(() => "No error shown");
      console.log("Current URL:", currentUrl);
      console.log("Error text:", errorText);
      throw error;
    }

    // Verify the newly created link is displayed
    await expect(page.getByText(uniqueName).first()).toBeVisible({
      timeout: 15000,
    });
  });
});

test.describe("Feedback Dashboard", () => {
  test("should display dashboard with feedback stats", async ({
    page,
    baseURL,
  }) => {
    await page.goto(baseURL ?? "");

    // Check dashboard elements
    await expect(
      page.getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();
    await expect(page.getByText("Feedback Received")).toBeVisible();
    await expect(page.getByText("Feedback Sent")).toBeVisible();
  });

  test("should navigate to received feedback page", async ({
    page,
    baseURL,
  }) => {
    await page.goto(baseURL ?? "");

    // Click on Received in sidebar
    await page.getByRole("link", { name: "Received" }).click();

    await expect(page).toHaveURL(/\/feedback$/);
  });

  test("should navigate to sent feedback page", async ({ page, baseURL }) => {
    await page.goto(baseURL ?? "");

    // Click on Sent in sidebar
    await page.getByRole("link", { name: "Sent" }).click();

    await expect(page).toHaveURL(/\/feedback\/sent$/);
  });
});

test.describe("Giver variety nudge", () => {
  test("the seed user, with props mostly from one colleague, sees the nudge", async ({
    page,
    baseURL,
  }) => {
    await page.goto(`${baseURL}/feedback`);

    const nudge = page.getByTestId("giver-variety-nudge");
    await expect(nudge).toBeVisible({ timeout: 15000 });
    await expect(nudge).toContainText(
      "Most of your recent props come from one or two people.",
    );
    await expect(
      nudge.getByRole("link", { name: "Share your link with someone else" }),
    ).toHaveAttribute("href", "/links");

    // Filtered views stay free of the nudge
    await page.goto(`${baseURL}/feedback?type=advice`);
    await expect(
      page.getByRole("heading", { name: "Advice received" }),
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("giver-variety-nudge")).toHaveCount(0);
  });
});

test.describe("Props export", () => {
  test("Export on /feedback downloads the received props as JSON", async ({
    page,
    baseURL,
  }) => {
    await page.goto(`${baseURL}/feedback`);

    const exportLink = page.getByRole("link", { name: "Export" });
    await expect(exportLink).toBeVisible({ timeout: 15000 });

    const downloadPromise = page.waitForEvent("download");
    await exportLink.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(
      /^props-export-\d{4}-\d{2}-\d{2}\.json$/,
    );

    const path = await download.path();
    const { readFile } = await import("node:fs/promises");
    const data = JSON.parse(await readFile(path, "utf8")) as {
      format: string;
      props: unknown[];
    };
    expect(data.format).toBe("props.to/export/v1");
    expect(data.props.length).toBeGreaterThan(0);
  });

  test("signed out, the export endpoint returns 401", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const response = await context.request.get(`${baseURL}/api/export/props`);
    expect(response.status()).toBe(401);
    await context.close();
  });
});

test.describe("Sidebar Navigation", () => {
  test("should have main navigation structure", async ({ page, baseURL }) => {
    await page.goto(baseURL ?? "");

    // Check that we're on the dashboard
    await expect(page).toHaveURL(baseURL ?? "");
    // Page should have loaded with content
    await expect(page.locator("body")).toBeVisible();
  });

  test("should navigate to templates page", async ({ page, baseURL }) => {
    await page.goto(baseURL ?? "");
    // Use exact match to get the sidebar link, not the dashboard card
    await page.getByRole("link", { name: "Templates", exact: true }).click();
    await expect(page).toHaveURL(/\/templates$/);
  });

  test("hides unfinished surfaces from navigation", async ({
    page,
    baseURL,
  }) => {
    await page.goto(baseURL ?? "");
    await expect(
      page.getByRole("link", { name: "Templates", exact: true }),
    ).toBeVisible();
    for (const name of ["Goals", "Reports", "Settings"]) {
      await expect(page.getByRole("link", { name, exact: true })).toHaveCount(
        0,
      );
    }
    await expect(page.getByRole("link", { name: "Set a Goal" })).toHaveCount(0);
  });

  test("unfinished routes 404", async ({ page, baseURL }) => {
    // notFound() inside a streamed Suspense boundary can still answer 200, so
    // assert on what is rendered
    for (const path of [
      "/settings",
      "/reports",
      "/goals",
      "/goals/new",
      "/goals/some-goal",
      "/goals/some-goal/edit",
      "/templates/some-template",
      "/templates/some-template/edit",
      "/links/some-link/edit",
    ]) {
      await page.goto(`${baseURL}${path}`);
      await expect(page.getByText("Page not found"), path).toBeVisible();
    }
  });
});

test.describe("Dashboard recent feedback", () => {
  test("lists recent approved feedback instead of a count", async ({
    page,
    baseURL,
  }) => {
    await page.goto(baseURL ?? "");
    // Mike has 20+ approved seeded items, so the card links to the full list
    await expect(
      page.getByRole("link", { name: /view all \d+/i }),
    ).toBeVisible();
    await expect(page.getByText(/you have \d+ feedback items/i)).toHaveCount(0);
  });
});

test.describe("Recipient response", () => {
  test("the recipient thanks a colleague and the choice persists", async ({
    page,
    baseURL,
  }) => {
    // Seeded props to Mike from John
    await page.goto(`${baseURL}/feedback`);
    await page
      .getByRole("link")
      .filter({ hasText: "Great collaboration on the marketing project" })
      .first()
      .click({ timeout: 15000 });
    await page.waitForURL(/\/feedback\/\d+$/, { timeout: 15000 });

    const thanks = page
      .getByTestId("feedback-response")
      .getByRole("button", { name: "Thank them" });
    const saved = page.waitForResponse(
      response =>
        response.request().method() === "POST" &&
        /\/feedback\/\d+$/.test(new URL(response.url()).pathname),
    );
    await thanks.click();
    await saved;
    await expect(thanks).toHaveAttribute("aria-pressed", "true");

    await page.reload();
    await expect(
      page
        .getByTestId("feedback-response")
        .getByRole("button", { name: "Thank them" }),
    ).toHaveAttribute("aria-pressed", "true", { timeout: 15000 });
    await expect(
      page
        .getByTestId("feedback-response")
        .getByRole("button", { name: "Tell me more" }),
    ).toHaveAttribute("aria-pressed", "false");
  });
});

test.describe("First props card", () => {
  test("is hidden for a user with three or more props", async ({
    page,
    baseURL,
  }) => {
    // Mike (default session) has many approved props in the seed
    await page.goto(`${baseURL}/`);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({
      timeout: 15000,
    });
    // Wait for the streamed sections before asserting the card is absent
    await expect(
      page.getByRole("heading", { name: "Recent Feedback" }),
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Get your first three props")).toHaveCount(0);
  });

  test.describe("for a user with fewer than three props", () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test("shows the progress and a way to ask", async ({ page }) => {
      const AUTH_URL = process.env.AUTH_URL ?? "";
      const APP_URL = process.env.PROPSTO_APP_URL ?? "";
      // Carol (Globex owner) receives no props in the seed and has no personal link
      await page.goto(AUTH_URL);
      await signInByPassword(page, "carol.white@globex.com", "P4ssw0rd");
      await page.waitForURL(`${APP_URL}/**`, { timeout: 30000 });

      await page.goto(`${APP_URL}/`);
      await expect(page.getByText("Get your first three props")).toBeVisible({
        timeout: 15000,
      });
      await expect(page.getByText(/\d of 3/)).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Create your props link" }),
      ).toBeVisible();
    });
  });
});
