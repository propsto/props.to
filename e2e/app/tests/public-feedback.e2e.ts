import { test, expect } from "@playwright/test";
import { signInAs, signedInPage } from "../../auth/utils/auth-methods";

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

// These tests run without authentication (public pages)
test.use({ storageState: { cookies: [], origins: [] } });

test.describe("Public Feedback Submission", () => {
  // Note: These tests use seeded data - user "mikeryan" has a feedback link "mike-props"

  test("should display user profile page", async ({ page, baseURL }) => {
    await page.goto(`${baseURL}/mikeryan`);
    await page.waitForLoadState("networkidle");

    // The profile page should show the user or their feedback links
    // Check that the page loads with meaningful content
    const heading = page.locator("h1, h2").first();
    await expect(heading).toBeVisible({ timeout: 15000 });
  });

  test("should display feedback links on user profile", async ({
    page,
    baseURL,
  }) => {
    await page.goto(`${baseURL}/mikeryan`);
    await page.waitForLoadState("networkidle");

    // mikeryan has a "Give me Props" feedback link from seed data
    await expect(page.getByText("Feedback Links")).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText("Give me Props")).toBeVisible({
      timeout: 10000,
    });
  });

  test("should navigate to feedback link from profile", async ({
    page,
    baseURL,
  }) => {
    await page.goto(`${baseURL}/mikeryan`);
    await page.waitForLoadState("networkidle");

    // Click on the "Give me Props" link
    await page.getByText("Give me Props").click();

    // Should navigate to the feedback form page
    await expect(page).toHaveURL(/\/mikeryan\/mike-props/);

    // Verify feedback form is displayed
    await expect(
      page.getByRole("heading", { name: /give feedback/i }),
    ).toBeVisible({ timeout: 15000 });
  });

  test("signed out, the link asks to sign in and shows no form", async ({
    page,
    baseURL,
  }) => {
    await page.goto(`${baseURL}/mikeryan/mike-props`);
    await expect(
      page.getByRole("heading", { name: /give feedback/i }),
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Sign in to give feedback")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Sign in to continue" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /submit feedback/i }),
    ).toHaveCount(0);
  });

  test("should display feedback form elements", async ({ page, baseURL }) => {
    await signInAs(page);
    await page.goto(`${baseURL}/mikeryan/mike-props`);
    await page.waitForLoadState("networkidle");

    // Verify the feedback form page loaded (h1 has "Give Feedback to")
    await expect(
      page.getByRole("heading", { name: /give feedback/i }),
    ).toBeVisible({ timeout: 15000 });

    // Verify the feedback form card title is present (CardTitle is a div, not heading)
    await expect(page.getByText(/share your feedback/i)).toBeVisible();

    // Quick Props asks two prompts: what they did (required, with an
    // example) and what it changed (optional)
    await expect(page.getByLabel(/what did they do/i)).toBeVisible();
    await expect(
      page.getByText(/you rewrote the onboarding checklist/i),
    ).toBeVisible();
    await expect(page.getByLabel(/what did it change for you/i)).toBeVisible();

    // Verify submit button is present
    await expect(
      page.getByRole("button", { name: /submit feedback/i }),
    ).toBeVisible();
  });

  test("should submit feedback through public link", async ({
    page,
    baseURL,
  }) => {
    await signInAs(page);
    await page.goto(`${baseURL}/mikeryan/mike-props`);
    await page.waitForLoadState("networkidle");

    // Wait for form to load (h1 has "Give Feedback to")
    await expect(
      page.getByRole("heading", { name: /give feedback/i }),
    ).toBeVisible({ timeout: 15000 });

    // Only the first prompt is filled, with one word: no length gate, and
    // "What did it change for you?" is optional
    await page.getByLabel(/what did they do/i).fill("Mentoring");
    await expect(page.getByLabel(/what did it change for you/i)).toHaveValue(
      "",
    );

    // Submit the form
    const submitButton = page.getByRole("button", { name: /submit feedback/i });
    await expect(submitButton).toBeEnabled();
    await submitButton.click();

    // Wait for navigation to thank you page
    await page.waitForURL(/\/mikeryan\/mike-props\/thanks/, { timeout: 20000 });

    // Verify thank you page (CardTitle is a div, not heading)
    await expect(page.getByText(/thank you/i).first()).toBeVisible({
      timeout: 15000,
    });
  });

  test("should handle non-existent user gracefully", async ({
    page,
    baseURL,
  }) => {
    await page.goto(`${baseURL}/nonexistentuser12345`);

    // Should show 404 or not found page
    // The app returns notFound() which shows a 404 page
    const pageContent = await page.textContent("body");
    expect(pageContent).toBeTruthy();

    // Check for 404 indicators
    const is404 =
      pageContent?.toLowerCase().includes("not found") ||
      pageContent?.includes("404") ||
      (await page.title()).toLowerCase().includes("not found");

    expect(is404).toBeTruthy();
  });

  test("should handle non-existent feedback link gracefully", async ({
    page,
    baseURL,
  }) => {
    await page.goto(`${baseURL}/mikeryan/nonexistentlink12345`);

    // Should show 404 or not found page
    const pageContent = await page.textContent("body");
    expect(pageContent).toBeTruthy();

    // Check for 404 indicators
    const is404 =
      pageContent?.toLowerCase().includes("not found") ||
      pageContent?.includes("404") ||
      (await page.title()).toLowerCase().includes("not found");

    expect(is404).toBeTruthy();
  });
});

test.describe("Giver relationship and project", () => {
  test("the recipient sees how the giver knows their work and the project", async ({
    page,
    browser,
    baseURL,
  }) => {
    const giver = `E2E Client ${Date.now()}`;
    await signInAs(page);
    await page.goto(`${baseURL}/mikeryan/mike-props`);
    await expect(
      page.getByRole("heading", { name: /give feedback/i }),
    ).toBeVisible({ timeout: 15000 });

    // The marker goes in the answer, which the card previews
    await page.getByLabel(/what did they do/i).fill(`Ran the cutover ${giver}`);
    await page
      .getByLabel(/how do you know their work/i)
      .selectOption({ label: "Client or customer" });
    await page.getByLabel(/project or engagement/i).fill("Billing migration");
    await page.getByRole("button", { name: /submit feedback/i }).click();
    await page.waitForURL(/\/mikeryan\/mike-props\/thanks/, { timeout: 20000 });

    // The recipient (Mike) opens it from their received feedback
    const appUrl = process.env.PROPSTO_APP_URL ?? "";
    const mike = await signedInPage(browser, "mike.ryan@example.com");
    await mike.goto(`${appUrl}/feedback`);
    await mike
      .getByRole("link")
      .filter({ hasText: giver })
      .first()
      .click({ timeout: 15000 });
    await mike.waitForURL(/\/feedback\/\d+$/, { timeout: 15000 });

    await expect(mike.getByTestId("feedback-relationship")).toHaveText(
      "Client or customer",
      { timeout: 15000 },
    );
    await expect(mike.getByTestId("feedback-about")).toHaveText(
      "About: Billing migration",
    );
    await mike.context().close();
  });
});

test.describe("Public Feedback Form Validation", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("should require feedback text before submission", async ({
    page,
    baseURL,
  }) => {
    await signInAs(page);
    await page.goto(`${baseURL}/mikeryan/mike-props`);
    await page.waitForLoadState("networkidle");

    // Wait for form to load (h1 has "Give Feedback to")
    await expect(
      page.getByRole("heading", { name: /give feedback/i }),
    ).toBeVisible({ timeout: 15000 });

    // Try to submit without filling feedback
    const submitButton = page.getByRole("button", { name: /submit feedback/i });
    await submitButton.click();

    // Should show the required-field error for the template's required field
    await expect(page.getByText(/is required/i)).toBeVisible({
      timeout: 5000,
    });

    // Should still be on the same page (not navigated to thanks)
    expect(page.url()).toContain("/mikeryan/mike-props");
    expect(page.url()).not.toContain("/thanks");
  });
});

test.describe("Thank You Page", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("should display thank you page content", async ({ page, baseURL }) => {
    // Navigate directly to a thanks path
    await page.goto(`${baseURL}/mikeryan/mike-props/thanks`);
    await page.waitForLoadState("networkidle");

    // The page should load successfully with thank you content
    await expect(page.locator("body")).toBeVisible();

    // Check for thank you title (CardTitle is a div, not heading)
    await expect(page.getByText(/thank you/i).first()).toBeVisible({
      timeout: 15000,
    });

    // Check for confirmation message
    await expect(
      page.getByText(/feedback has been submitted successfully/i),
    ).toBeVisible();

    // Check for "Learn More" link
    await expect(
      page.getByRole("link", { name: /learn more about props\.to/i }),
    ).toBeVisible();
  });
});

test.describe("Anonymous Feedback Toggle", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("should toggle anonymous submission", async ({ page, baseURL }) => {
    await signInAs(page);
    await page.goto(`${baseURL}/mikeryan/mike-props`);
    await page.waitForLoadState("networkidle");

    // Wait for form to load (h1 has "Give Feedback to")
    await expect(
      page.getByRole("heading", { name: /give feedback/i }),
    ).toBeVisible({ timeout: 15000 });

    // Check if anonymous toggle is visible
    const anonymousToggle = page.getByRole("switch");
    if (await anonymousToggle.isVisible()) {
      // Initially, the giver's context fields are visible (non-anonymous by
      // default); the name itself comes from the account
      const nameField = page.getByLabel(/how do you know their work/i);
      await expect(nameField).toBeVisible();

      // Toggle to anonymous
      await anonymousToggle.click();

      // The context fields should now be hidden
      await expect(nameField).not.toBeVisible({ timeout: 5000 });

      // Toggle back to non-anonymous
      await anonymousToggle.click();

      // The context fields should be visible again
      await expect(nameField).toBeVisible({ timeout: 5000 });
    }
  });
});

test.describe("Organization Landing", () => {
  // Seed: Acme has default settings (external feedback off), so only members
  // see its member directory
  test("hides member links from signed-out visitors of a members-only org", async ({
    page,
    baseURL,
  }) => {
    await page.goto(`${baseURL}/acme`);
    await expect(
      page.getByRole("heading", { name: "Acme Inc.", level: 1 }),
    ).toBeVisible({ timeout: 15000 });
    await expect(
      page.getByText("No public feedback links available"),
    ).toBeVisible();
    await expect(page.getByText("John at Acme")).toHaveCount(0);
  });

  test("shows a member the org's member links", async ({ page }) => {
    const appUrl = process.env.PROPSTO_APP_URL ?? "";
    await signInAs(page, "mike.ryan@example.com");

    await page.goto(`${appUrl}/acme`);
    const link = page.getByRole("link", { name: /John at Acme/ });
    await expect(link).toHaveAttribute("href", "/acme/john.doe/john-acme", {
      timeout: 15000,
    });
    // Other orgs' links never show up here
    await expect(page.getByText("Carol at Globex")).toHaveCount(0);
  });
});
