import { test, expect, type Browser, type Page } from "@playwright/test";
import { signInByPassword } from "../../auth/utils/auth-methods";

/**
 * Internal vs external entity feedback (#293). A signed-out visitor and John
 * (an Acme member, signed in) each give feedback on "Acme Website"; Mike (Acme
 * OWNER, the default storage state) approves whatever waits in moderation. On
 * the entity page the visitor's item sits under "From outside the
 * organization" with an External badge and John's under "From members" with a
 * Member badge; nowhere are the two merged into one count.
 */

const AUTH_URL = process.env.AUTH_URL ?? "";
const APP_URL = process.env.PROPSTO_APP_URL ?? "";
const MEMBER = "john.doe@acme.com";
const LINK = `${APP_URL}/acme/website/feedback`;

const run = Date.now();
const VISITOR_TEXT = `The docs search is quick ${run}`;
const MEMBER_TEXT = `Our onboarding page loads slowly ${run}`;

async function signedIn(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext({
    storageState: { cookies: [], origins: [] },
  });
  const page = await context.newPage();
  await page.goto(AUTH_URL);
  await signInByPassword(page, email, "P4ssw0rd");
  await page.waitForURL(`${APP_URL}/**`, { timeout: 30000 });
  return page;
}

async function submit(
  page: Page,
  text: string,
  anonymous = false,
): Promise<void> {
  await page.goto(LINK);
  await expect(
    page.getByRole("heading", { name: "Give feedback on Acme Website" }),
  ).toBeVisible({ timeout: 15000 });
  if (anonymous) await page.getByRole("switch").click(); // Submit anonymously
  await page.locator("textarea").first().fill(text);
  await page.getByRole("button", { name: /submit feedback/i }).click();
  await page.waitForURL(/\/acme\/website\/feedback\/thanks/, {
    timeout: 20000,
  });
}

test.describe.serial("entity feedback: members and outsiders apart", () => {
  test("a signed-out visitor gives feedback", async ({ browser }) => {
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const visitor = await context.newPage();
    await submit(visitor, VISITOR_TEXT, true);
    await context.close();
  });

  test("John, a member, gives feedback", async ({ browser }) => {
    const john = await signedIn(browser, MEMBER);
    await submit(john, MEMBER_TEXT);
    await john.context().close();
  });

  test("the entity page shows them in separate sections", async ({ page }) => {
    await page.goto(`${APP_URL}/org/acme/admin/moderation`);
    await expect(page.getByRole("heading").first()).toBeVisible({
      timeout: 15000,
    });
    for (const text of [VISITOR_TEXT, MEMBER_TEXT]) {
      const pending = page
        .getByTestId("pending-feedback")
        .filter({ hasText: text });
      if ((await pending.count()) > 0) {
        await pending.getByRole("button", { name: "Approve" }).click();
        await expect(pending).toHaveCount(0, { timeout: 15000 });
      }
    }

    await page.goto(`${APP_URL}/org/acme/admin/entities`);
    const entity = page
      .getByTestId("entity")
      .filter({ hasText: "Acme Website" });
    const feedbackLink = entity.getByRole("link", { name: /Feedback/ });
    await expect(feedbackLink).toHaveText(
      /Feedback \(\d+ external · \d+ from members/,
    );
    await feedbackLink.click();

    const external = page.getByTestId("entity-feedback-external");
    const internal = page.getByTestId("entity-feedback-internal");
    await expect(external).toBeVisible({ timeout: 15000 });

    const visitorItem = external
      .getByTestId("entity-feedback")
      .filter({ hasText: VISITOR_TEXT });
    await expect(visitorItem).toBeVisible();
    await expect(visitorItem.getByTestId("entity-feedback-source")).toHaveText(
      "External",
    );
    await expect(internal).not.toContainText(VISITOR_TEXT);

    const memberItem = internal
      .getByTestId("entity-feedback")
      .filter({ hasText: MEMBER_TEXT });
    await expect(memberItem).toBeVisible();
    await expect(memberItem.getByTestId("entity-feedback-source")).toHaveText(
      "Member",
    );
    await expect(external).not.toContainText(MEMBER_TEXT);
  });
});
