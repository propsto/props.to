import { test, expect, type Browser, type Page } from "@playwright/test";
import { signInByPassword, signedInPage } from "../../auth/utils/auth-methods";

/**
 * Audience rings on entity links (#300). Mike (Acme OWNER, the default storage
 * state) creates a "Company" link on "Acme Website". A signed-out visitor is
 * refused with the members-only message and a sign-in button; John (an Acme
 * member, signed in) submits through it. On the entity page John's item
 * carries the "Company" ring badge.
 */

const AUTH_URL = process.env.AUTH_URL ?? "";
const APP_URL = process.env.PROPSTO_APP_URL ?? "";
const MEMBER = "john.doe@acme.com";

const run = Date.now();
const LINK_NAME = `Staff preview ${run}`;
const SLUG = `ring-${run}`;
const LINK = `${APP_URL}/acme/website/${SLUG}`;
const TEXT = `The new header is easier to scan ${run}`;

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

test.describe.serial("entity links: audience rings", () => {
  test("Mike creates a Company link on Acme Website", async ({ page }) => {
    await page.goto(`${APP_URL}/org/acme/admin/entities`);
    const entity = page
      .getByTestId("entity")
      .filter({ hasText: "Acme Website" });
    await entity.getByRole("button", { name: "New Link" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Link Name").fill(LINK_NAME);
    await dialog.getByLabel(/Slug/).fill(SLUG);
    await expect(dialog).toContainText(
      "Team and Company links only take feedback from signed-in members.",
    );
    await dialog.getByLabel("Audience").click();
    await page.getByRole("option", { name: "Company" }).click();
    await dialog.getByRole("button", { name: "Create" }).click();
    await expect(dialog).toBeHidden({ timeout: 15000 });

    await expect(
      entity
        .getByTestId("entity-link")
        .filter({ hasText: LINK_NAME })
        .getByTestId("link-audience"),
    ).toHaveText("Company", { timeout: 15000 });
  });

  test("a signed-out visitor is asked to sign in, a signed-in outsider sees the members-only message", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const visitor = await context.newPage();
    await visitor.goto(LINK);
    await expect(visitor.getByText("Sign in to give feedback")).toBeVisible({
      timeout: 15000,
    });
    await expect(
      visitor.getByRole("link", { name: "Sign in to continue" }),
    ).toBeVisible();
    await expect(visitor.locator("textarea")).toHaveCount(0);
    await context.close();

    const outsider = await signedInPage(browser);
    await outsider.goto(LINK);
    await expect(
      outsider.getByText(
        "Only members of this organization can give feedback here",
      ),
    ).toBeVisible({ timeout: 15000 });
    await expect(outsider.locator("textarea")).toHaveCount(0);
    await outsider.context().close();
  });

  test("John, a member, submits through it", async ({ browser }) => {
    const john = await signedIn(browser, MEMBER);
    await john.goto(LINK);
    await expect(
      john.getByRole("heading", { name: "Give feedback on Acme Website" }),
    ).toBeVisible({ timeout: 15000 });
    await john.locator("textarea").first().fill(TEXT);
    await john.getByRole("button", { name: /submit feedback/i }).click();
    await john.waitForURL(new RegExp(`/acme/website/${SLUG}/thanks`), {
      timeout: 20000,
    });
    await john.context().close();
  });

  test("the item on the entity page carries the Company badge", async ({
    page,
  }) => {
    // Member feedback is approved straight away unless the org moderates it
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
    await expect(item).toContainText(LINK_NAME);
    await expect(item.getByTestId("entity-feedback-ring")).toHaveText(
      "Company",
    );
  });
});
