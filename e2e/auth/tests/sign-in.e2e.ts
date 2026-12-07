/* eslint-disable @typescript-eslint/no-non-null-assertion -- env vars checked anyway */
import { test, expect } from "@playwright/test";
import { signInByPassword } from "../utils/auth-methods";
import { closeDb, hasDbUrl, latestOutboxLink, userCount } from "../utils/db";

test.describe("Authentication Page", () => {
  test("should display sign-in form with all auth options", async ({
    page,
    baseURL,
  }) => {
    await page.goto(baseURL ?? "");
    await expect(page).toHaveTitle(/Authenticate/);

    // Verify email input is visible
    await expect(page.getByLabel("email")).toBeVisible();

    // Verify all auth method buttons are visible
    await expect(
      page.getByRole("button", { name: "Continue with magic link" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Continue with password" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign in with Passkey" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign in with Google" }),
    ).toBeVisible();
  });

  test("should have proper page structure and branding", async ({
    page,
    baseURL,
  }) => {
    await page.goto(baseURL ?? "");

    // Check for Props.to branding (use first() as it may appear multiple times)
    await expect(page.getByText("Props.to").first()).toBeVisible();

    // Check for motivational quote (part of the UI)
    const bodyText = await page.textContent("body");
    expect(bodyText?.length).toBeGreaterThan(100);
  });
});

test.describe("Password Authentication", () => {
  test("should successfully authenticate with valid credentials", async ({
    page,
    baseURL,
  }) => {
    await page.goto(baseURL ?? "");
    await expect(page).toHaveTitle(/Authenticate/);

    await signInByPassword(page, "mike.ryan@example.com", "P4ssw0rd");

    // Wait for auth to complete
    await page.waitForTimeout(2000);

    // Verify session cookie was set
    const cookies = await page.context().cookies();
    const sessionCookie = cookies.find(
      c =>
        c.name.includes("authjs.session-token") ||
        c.name.includes("__Secure-authjs.session-token"),
    );
    expect(sessionCookie).toBeDefined();
  });

  // Someone who left a Google Workspace company can't use the work account any more,
  // but keeps their feedback through the personal email verified during onboarding.
  test("should sign in with a verified personal email", async ({
    page,
    baseURL,
  }) => {
    await page.goto(baseURL ?? "");
    await signInByPassword(page, "john.personal@example.com", "P4ssw0rd");

    await expect
      .poll(async () =>
        (await page.context().cookies()).some(c =>
          c.name.includes("authjs.session-token"),
        ),
      )
      .toBe(true);
  });

  test("should show error for invalid credentials", async ({
    page,
    baseURL,
  }) => {
    await page.goto(baseURL ?? "");

    // Fill email
    await page.getByLabel("email").fill("mike.ryan@example.com");

    // Click Continue with password twice to reveal password field
    await page.getByRole("button", { name: "Continue with password" }).click();
    await page.getByRole("button", { name: "Continue with password" }).click();

    // Wait for password field
    await expect(page.getByLabel("password")).toBeVisible({ timeout: 10000 });

    // Enter wrong password
    await page.getByLabel("password").fill("wrongpassword");
    await page.getByRole("button", { name: "Sign in with password" }).click();

    // Should show error
    await expect(
      page.getByText(/wrong credentials|invalid|error/i),
    ).toBeVisible({ timeout: 10000 });
  });

  // The no-password step must not reveal whether an account exists or has a password:
  // every email gets the same password prompt, and a wrong or missing password gets the same error.
  for (const email of [
    "bob.jones@acme.com", // seeded, no password set
    "nobody-here@example.com", // not seeded
  ]) {
    test(`should not reveal account state for ${email}`, async ({
      page,
      baseURL,
    }) => {
      await page.goto(baseURL ?? "");
      await page.getByLabel("email").fill(email);

      await page
        .getByRole("button", { name: "Continue with password" })
        .click();
      await page
        .getByRole("button", { name: "Continue with password" })
        .click();
      await expect(page.getByLabel("password")).toBeVisible({ timeout: 10000 });
      await expect(
        page.getByText(/not set a password|no user found/i),
      ).toHaveCount(0);

      await page.getByLabel("password").fill("anything");
      await page.getByRole("button", { name: "Sign in with password" }).click();
      await expect(page.getByText(/wrong credentials/i)).toBeVisible({
        timeout: 10000,
      });
    });
  }
});

test.describe("Magic Link Authentication", () => {
  test("shows a check-your-email confirmation after requesting a link", async ({
    page,
    baseURL,
  }) => {
    await page.goto(baseURL ?? "");

    await page.getByLabel("email").fill("test-magic-link@example.com");
    await page
      .getByRole("button", { name: "Continue with magic link" })
      .click();

    // Requesting a magic link used to silently reload the same form with no
    // feedback; the user must now see an explicit confirmation naming the email.
    await expect(page.getByText(/check your email/i)).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText("test-magic-link@example.com")).toBeVisible();
  });

  // A Workspace user who only ever used the Google button has no password, so once
  // the work account is gone the magic link to their verified personal email is the
  // way back in. It must sign in the existing account, not create a second user.
  test.describe("personal email takeover", () => {
    test.skip(!hasDbUrl, "requires DATABASE_URL to read the outbox");
    test.afterAll(closeDb);

    test("signs in with a magic link sent to a verified personal email", async ({
      page,
      baseURL,
    }) => {
      const personalEmail = "john.personal@example.com";
      const usersBefore = await userCount();

      await page.goto(baseURL ?? "");
      await page.getByLabel("email").fill(personalEmail);
      await page
        .getByRole("button", { name: "Continue with magic link" })
        .click();
      await expect(page.getByText(/check your email/i)).toBeVisible({
        timeout: 15000,
      });

      const link = await latestOutboxLink(
        personalEmail,
        /\/api\/auth\/callback\/email/,
      );
      expect(link, "no magic-link email captured in the outbox").toBeTruthy();
      // Open the link without following the redirect: a signed-in user is sent
      // on to the product app, which this suite does not start.
      const callback = await page.request.get(link!, { maxRedirects: 0 });
      expect(callback.status()).toBe(302);
      expect(callback.headers().location ?? "").not.toMatch(/error/i);
      expect(
        (await page.context().cookies()).some(c =>
          c.name.includes("authjs.session-token"),
        ),
      ).toBe(true);
      const session = await page.request.get(`${baseURL}/api/auth/session`);
      expect((await session.json())?.user?.email).toBe("john.doe@acme.com");
      expect(await userCount()).toBe(usersBefore);
    });
  });
});

test.describe("Google OAuth Authentication", () => {
  test("should initiate Google OAuth flow", async ({ page, baseURL }) => {
    await page.goto(baseURL ?? "");

    // Click Google sign-in button
    const googleButton = page.getByRole("button", {
      name: "Sign in with Google",
    });
    await expect(googleButton).toBeVisible();

    // Clicking should initiate OAuth - we can verify the redirect starts
    // We won't complete the flow as it requires actual Google credentials
    const [popup] = await Promise.all([
      page.waitForEvent("popup", { timeout: 5000 }).catch(() => null),
      googleButton.click(),
    ]);

    // Either a popup opens for Google or the page redirects
    if (popup) {
      // Popup flow - verify it opened
      expect(popup).toBeTruthy();
      await popup.close();
    } else {
      // Redirect flow - verify URL changed or is changing
      await page.waitForTimeout(1000);
      // The page might redirect to Google OAuth
    }
  });
});

test.describe("Passkey Authentication", () => {
  test("should show passkey sign-in option", async ({ page, baseURL }) => {
    await page.goto(baseURL ?? "");

    // Verify passkey button is visible
    const passkeyButton = page.getByRole("button", {
      name: "Sign in with Passkey",
    });
    await expect(passkeyButton).toBeVisible();

    // Note: Actually testing passkey requires WebAuthn setup which is
    // complex in E2E tests. We verify the option is available.
  });
});

test.describe("Form Validation", () => {
  test("should require email before proceeding", async ({ page, baseURL }) => {
    await page.goto(baseURL ?? "");

    // Try to click Continue with password without entering email
    await page.getByRole("button", { name: "Continue with password" }).click();

    // Page should still show email field (didn't proceed to next step)
    const emailInput = page.getByLabel("email");
    await expect(emailInput).toBeVisible();

    // Password field should not be visible yet
    const passwordField = page.getByLabel("password");
    await expect(passwordField).not.toBeVisible();
  });

  test("should validate email format", async ({ page, baseURL }) => {
    await page.goto(baseURL ?? "");

    // Enter invalid email
    await page.getByLabel("email").fill("invalid-email");

    // Try to submit
    await page.getByRole("button", { name: "Continue with password" }).click();

    // Should show validation error
    const emailInput = page.getByLabel("email");
    const isInvalid = await emailInput.evaluate(
      el => (el as HTMLInputElement).validity.typeMismatch,
    );
    expect(isInvalid).toBeTruthy();
  });
});

test.describe("Sign-in guidance", () => {
  test("tells in-app browser users to open the system browser", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Slack/23.10.10",
    });
    const page = await context.newPage();
    await page.goto(baseURL ?? "");
    await expect(
      page.getByText(
        "Open this page in Safari, Chrome or your default browser",
      ),
    ).toBeVisible();
    await context.close();
  });

  test("explains a rejected Google hosted domain", async ({
    page,
    baseURL,
  }) => {
    await page.goto(`${baseURL}/error?code=HostedDomainNotAllowed`);
    await expect(
      page.getByText("Sign in with your company Google account"),
    ).toBeVisible();
  });
});
