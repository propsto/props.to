import { test, expect, type Browser, type Page } from "@playwright/test";
import { signInByPassword } from "../../auth/utils/auth-methods";

/**
 * Moderation queue (pilot readiness gate 4). Seed holds two PENDING_MODERATION
 * acme submissions to John ("Pending feedback to approve" / "... to reject").
 * Runs as mike (Acme OWNER); John is a plain acme member and the recipient.
 * Not idempotent on a database that is not reseeded (previews reseed per build).
 */

const AUTH_URL = process.env.AUTH_URL ?? "";
const APP_URL = process.env.PROPSTO_APP_URL ?? "";
const RECIPIENT = "john.doe@acme.com";
const GIVER = "jane.smith@acme.com";
const RETURN_REASON = `Please name one thing John did ${Date.now()}`;
const TO_APPROVE = "Pending feedback to approve";
const TO_REJECT = "Pending feedback to reject";

async function signedInPage(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext({
    storageState: { cookies: [], origins: [] },
  });
  const page = await context.newPage();
  await page.goto(AUTH_URL);
  await signInByPassword(page, email, "P4ssw0rd");
  await page.waitForURL(`${APP_URL}/**`, { timeout: 30000 });
  return page;
}

function recipientPage(browser: Browser): Promise<Page> {
  return signedInPage(browser, RECIPIENT);
}

function pendingCard(page: Page, text: string) {
  return page.getByTestId("pending-feedback").filter({ hasText: text });
}

test.describe
  .serial("moderation: pending is hidden until approved, approval notifies, a return reaches the giver", () => {
  test("recipient does not see pending feedback", async ({ browser }) => {
    const john = await recipientPage(browser);
    await john.goto(`${APP_URL}/feedback`);
    await expect(
      john.getByRole("heading", { name: "Feedback Received" }),
    ).toBeVisible({ timeout: 15000 });
    await expect(john.getByText(TO_APPROVE)).toHaveCount(0);
    await expect(john.getByText(TO_REJECT)).toHaveCount(0);
    await john.context().close();
  });

  test("admin approves one and returns the other to the giver", async ({
    page,
  }) => {
    await page.goto(`${APP_URL}/org/acme/admin/moderation`);
    await expect(pendingCard(page, TO_APPROVE)).toBeVisible({
      timeout: 15000,
    });

    await pendingCard(page, TO_APPROVE)
      .getByRole("button", { name: "Approve" })
      .click();
    await expect(pendingCard(page, TO_APPROVE)).toHaveCount(0, {
      timeout: 15000,
    });

    const toReject = pendingCard(page, TO_REJECT);
    await toReject.getByRole("button", { name: "Return to giver" }).click();
    await toReject.getByLabel("Reason shown to the giver").fill(RETURN_REASON);
    await toReject.getByRole("button", { name: "Send back" }).click();
    await expect(pendingCard(page, TO_REJECT)).toHaveCount(0, {
      timeout: 15000,
    });

    await page.goto(`${APP_URL}/org/acme/admin/audit`);
    await expect(page.getByText("Feedback approved").first()).toBeVisible();
    await expect(page.getByText("Feedback rejected").first()).toBeVisible();
  });

  test("recipient sees only the approved one and got the email", async ({
    browser,
  }) => {
    const john = await recipientPage(browser);
    await john.goto(`${APP_URL}/feedback`);
    await expect(john.getByText(TO_APPROVE)).toBeVisible({ timeout: 15000 });
    await expect(john.getByText(TO_REJECT)).toHaveCount(0);

    const res = await john.request.get(
      `${APP_URL}/api/preview-mail?to=${encodeURIComponent(RECIPIENT)}`,
    );
    expect(res.ok(), `preview-mail returned ${res.status()}`).toBe(true);
    const emails = (await res.json()) as { subject: string }[];
    expect(
      emails.some(e => /sent you feedback/i.test(e.subject)),
      "no feedback notification in the outbox",
    ).toBe(true);
    await john.context().close();
  });

  test("giver sees the returned item and its reason", async ({ browser }) => {
    const jane = await signedInPage(browser, GIVER);
    await jane.goto(`${APP_URL}/feedback/sent`);
    const returned = jane
      .getByRole("link")
      .filter({ hasText: TO_REJECT })
      .filter({ hasText: "Returned to you" });
    await expect(returned).toBeVisible({ timeout: 15000 });
    await returned.click();
    await expect(jane.getByTestId("return-reason")).toContainText(
      RETURN_REASON,
      { timeout: 15000 },
    );
    await jane.context().close();
  });
});

// Acme moderates with auto-approve on (the onboarding default), so a member's
// props reach the recipient without waiting for an admin.
test("member feedback skips the moderation queue", async ({
  page,
  browser,
}) => {
  const text = `Member props, no queue ${Date.now()}`;
  await page.goto(`${APP_URL}/acme/john.doe/john-acme`);
  await page.getByLabel(/what did they do/i).fill(text);
  await page.getByRole("button", { name: /submit feedback/i }).click();
  await page.waitForURL(/\/john-acme\/thanks/, { timeout: 20000 });

  await page.goto(`${APP_URL}/org/acme/admin/moderation`);
  await expect(page.getByText(text)).toHaveCount(0);

  const john = await recipientPage(browser);
  await john.goto(`${APP_URL}/feedback`);
  await expect(john.getByText(text)).toBeVisible({ timeout: 15000 });
  await john.context().close();
});
