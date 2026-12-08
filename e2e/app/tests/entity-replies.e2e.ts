import { test, expect, type Browser, type Page } from "@playwright/test";
import { signInByPassword } from "../../auth/utils/auth-methods";

/**
 * Owner replies on entity feedback. John (an Acme member) gives named feedback
 * on "Acme Website"; Mike (Acme OWNER, the default storage state) approves it
 * if it waits in moderation, sets "Considering" with a reply on the entity
 * page, and John sees the state and the reply on his Sent list.
 */

const AUTH_URL = process.env.AUTH_URL ?? "";
const APP_URL = process.env.PROPSTO_APP_URL ?? "";
const GIVER = "john.doe@acme.com";

const run = Date.now();
const TEXT = `The search box finds old posts ${run}`;
const REPLY = `We are looking at the ranking ${run}`;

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

test.describe
  .serial("entity feedback: the org replies, the giver sees it", () => {
  test("John gives named feedback on the entity", async ({ browser }) => {
    const john = await signedIn(browser, GIVER);
    await john.goto(`${APP_URL}/acme/website/feedback`);
    await expect(
      john.getByRole("heading", { name: "Give feedback on Acme Website" }),
    ).toBeVisible({ timeout: 15000 });
    await expect(
      john.getByText(
        "Acme Inc. reads and replies to feedback about Acme Website",
      ),
    ).toBeVisible();
    await john.locator("textarea").first().fill(TEXT);
    await john.getByRole("button", { name: /submit feedback/i }).click();
    await john.waitForURL(/\/acme\/website\/feedback\/thanks/, {
      timeout: 20000,
    });
    await john.context().close();
  });

  test("Mike sets a state and a reply on the entity page", async ({ page }) => {
    // Member feedback may be auto-approved; approve it if it waits
    await page.goto(`${APP_URL}/org/acme/admin/moderation`);
    await expect(page.getByRole("heading").first()).toBeVisible({
      timeout: 15000,
    });
    const pending = page
      .getByTestId("pending-feedback")
      .filter({ hasText: TEXT });
    if ((await pending.count()) > 0) {
      await pending.getByRole("button", { name: "Approve" }).click();
      await expect(pending).toHaveCount(0, { timeout: 15000 });
    }

    await page.goto(`${APP_URL}/org/acme/admin/entities`);
    await page
      .getByTestId("entity")
      .filter({ hasText: "Acme Website" })
      .getByRole("link", { name: /Feedback/ })
      .click();
    const item = page.getByTestId("entity-feedback").filter({ hasText: TEXT });
    await expect(item).toBeVisible({ timeout: 15000 });
    await expect(item.getByTestId("entity-feedback-state")).toHaveText(
      "Received",
    );

    await item.getByRole("combobox").click();
    await page.getByRole("option", { name: "Considering" }).click();
    await item.getByLabel("Reply").fill(REPLY);
    await item.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Reply saved")).toBeVisible({
      timeout: 15000,
    });

    // It survives a reload and is in the audit log
    await page.reload();
    const saved = page.getByTestId("entity-feedback").filter({ hasText: TEXT });
    await expect(saved.getByTestId("entity-feedback-state")).toHaveText(
      "Considering",
      { timeout: 15000 },
    );
    await expect(saved).toContainText(REPLY);

    await page.goto(`${APP_URL}/org/acme/admin/audit`);
    await expect(
      page.getByText("Entity feedback answered").first(),
    ).toBeVisible({ timeout: 15000 });
  });

  test("John sees the state and the reply on his Sent list", async ({
    browser,
  }) => {
    const john = await signedIn(browser, GIVER);
    await john.goto(`${APP_URL}/feedback/sent`);
    const card = john.getByRole("link").filter({ hasText: TEXT });
    await expect(card).toBeVisible({ timeout: 15000 });
    await expect(card.getByTestId("entity-feedback-state")).toHaveText(
      "Considering",
    );
    await expect(card.getByTestId("entity-feedback-reply")).toContainText(
      `Reply from Acme Inc.: ${REPLY}`,
    );
    await john.context().close();
  });
});
