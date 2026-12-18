import { test, expect } from "@playwright/test";
import {
  seedPendingGoogleLink,
  latestOutboxLink,
  isGoogleLinked,
  googleLinkOwnerEmail,
  usersWithEmail,
  pendingLinkCount,
  resetGoogleLink,
  closeDb,
  hasDbUrl,
} from "../utils/db";

/**
 * The "link your existing account" step, reached when a Google Workspace user
 * signs in but already has an email/password account. A real Google sign-in
 * mints the pending link; here we seed it directly so the test is hermetic.
 *
 * Bob is seeded with a password (bob.jones@acme.com / P4ssw0rd) and is an Acme
 * member, so after linking he continues onboarding rather than finishing.
 * Both tests reset Bob's Google link first so they survive a non-reseeded DB.
 *
 * Needs direct DB setup, so it skips when DATABASE_URL is absent (CI runs E2E
 * against a deployed preview with no DB for the runner); runs locally.
 */
const BOB = "bob.jones@acme.com";
const PROVIDER_ID = "e2e-google-bob-link";

test.describe.serial("Google account linking", () => {
  test.skip(!hasDbUrl, "requires DATABASE_URL for DB setup");

  test.beforeEach(async () => {
    await resetGoogleLink(BOB, PROVIDER_ID);
  });

  test.afterAll(async () => {
    await resetGoogleLink(BOB, PROVIDER_ID);
    await closeDb();
  });

  test("magic link finishes linking and targets the completion route", async ({
    page,
    baseURL,
  }) => {
    const token = await seedPendingGoogleLink({
      email: BOB,
      providerAccountId: PROVIDER_ID,
      hostedDomain: "acme.com",
    });

    await page.goto(`${baseURL}/welcome?step=link-account&token=${token}`);
    await page.getByRole("button", { name: "Send Magic Link" }).click();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText(/check your email/i)).toBeVisible({
      timeout: 15000,
    });

    // Regression: the emailed link must carry a callbackUrl to the completion
    // route. next-auth v5 ignores the v4 `callbackUrl` option, so the link used
    // to fall back to the current page and linking never ran.
    const link = await latestOutboxLink(BOB, /\/api\/auth\/callback\/email/);
    expect(link, "no magic-link email captured in the outbox").toBeTruthy();
    const callbackUrl = new URL(link!).searchParams.get("callbackUrl") ?? "";
    expect(callbackUrl).toContain("/api/link-account/complete");

    // Following the link proves email ownership and finishes the link.
    await page.goto(link!);
    await expect(page.getByText("Choose verification method")).toHaveCount(0);
    expect(await isGoogleLinked(PROVIDER_ID)).toBe(true);
    expect(await pendingLinkCount(BOB)).toBe(0);
  });

  test("password verification links the account and creates a session", async ({
    page,
    baseURL,
  }) => {
    const token = await seedPendingGoogleLink({
      email: BOB,
      providerAccountId: PROVIDER_ID,
      hostedDomain: "acme.com",
    });

    await page.goto(`${baseURL}/welcome?step=link-account&token=${token}`);
    await page.getByRole("button", { name: "Use Password" }).click();
    await page
      .getByPlaceholder("Your existing account password")
      .fill("P4ssw0rd");
    await page.getByRole("button", { name: "Next", exact: true }).click();

    // Regression: verifying the password must also sign Bob in. Without that the
    // next step had no session and bounced to /error?code=InvalidSession.
    await expect(page.getByText("Choose verification method")).toHaveCount(0, {
      timeout: 15000,
    });
    await expect(page).not.toHaveURL(/\/error/);
    expect(await isGoogleLinked(PROVIDER_ID)).toBe(true);
  });
});

/**
 * Someone who left their company signs in with their own Google account, whose
 * address is the personal email they verified during onboarding. That must
 * link to the account they already have, the one holding their feedback, and
 * never start a second account. John is seeded with that personal email.
 */
const JOHN = "john.doe@acme.com";
const JOHN_PERSONAL = "john.personal@example.com";
const PERSONAL_PROVIDER_ID = "e2e-google-john-personal";

test.describe.serial("Personal Google account linking", () => {
  test.skip(!hasDbUrl, "requires DATABASE_URL for DB setup");

  test.beforeEach(async () => {
    await resetGoogleLink(JOHN_PERSONAL, PERSONAL_PROVIDER_ID);
  });

  test.afterAll(async () => {
    await resetGoogleLink(JOHN_PERSONAL, PERSONAL_PROVIDER_ID);
    await closeDb();
  });

  test("links to the existing account through the verified personal email", async ({
    page,
    baseURL,
  }) => {
    const token = await seedPendingGoogleLink({
      email: JOHN_PERSONAL,
      providerAccountId: PERSONAL_PROVIDER_ID,
    });

    await page.goto(`${baseURL}/welcome?step=link-account&token=${token}`);
    await page.getByRole("button", { name: "Use Password" }).click();
    await page
      .getByPlaceholder("Your existing account password")
      .fill("P4ssw0rd");
    await page.getByRole("button", { name: "Next", exact: true }).click();

    await expect(page.getByText("Choose verification method")).toHaveCount(0, {
      timeout: 15000,
    });
    await expect(page).not.toHaveURL(/\/error/);
    // Linked to John's own account, with no new user under the personal address
    expect(await googleLinkOwnerEmail(PERSONAL_PROVIDER_ID)).toBe(JOHN);
    expect(await usersWithEmail(JOHN_PERSONAL)).toBe(0);
    expect(await pendingLinkCount(JOHN_PERSONAL)).toBe(0);
  });

  test("the magic link to the personal email links the same account", async ({
    page,
    baseURL,
  }) => {
    const token = await seedPendingGoogleLink({
      email: JOHN_PERSONAL,
      providerAccountId: PERSONAL_PROVIDER_ID,
    });

    await page.goto(`${baseURL}/welcome?step=link-account&token=${token}`);
    await page.getByRole("button", { name: "Send Magic Link" }).click();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText(/check your email/i)).toBeVisible({
      timeout: 15000,
    });

    const link = await latestOutboxLink(
      JOHN_PERSONAL,
      /\/api\/auth\/callback\/email/,
    );
    expect(link, "no magic-link email captured in the outbox").toBeTruthy();
    // Hop by hop, without following the last redirect: John finished
    // onboarding, so he is sent on to the product app, which this suite does
    // not start.
    const callback = await page.request.get(link!, { maxRedirects: 0 });
    expect(callback.status()).toBe(302);
    const completion = callback.headers().location ?? "";
    expect(completion).toContain("/api/link-account/complete");
    const linked = await page.request.get(completion, { maxRedirects: 0 });
    expect(linked.headers().location ?? "").not.toMatch(/error/i);
    expect(await googleLinkOwnerEmail(PERSONAL_PROVIDER_ID)).toBe(JOHN);
    expect(await usersWithEmail(JOHN_PERSONAL)).toBe(0);
  });
});
