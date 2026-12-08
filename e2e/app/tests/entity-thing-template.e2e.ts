import { test, expect } from "@playwright/test";

/**
 * Thing feedback template (#291). Mike (Acme OWNER, the default storage
 * state) opens "New Link" on the seeded entity "Acme Website": the "Thing
 * feedback" template is preselected. A signed-out visitor opens the new link,
 * sees "What worked?" before "What one thing would you change?", tags it as an
 * idea and submits.
 */

const APP_URL = process.env.PROPSTO_APP_URL ?? "";

const run = Date.now();
const SLUG = `thing-${run}`;

test.describe.serial("entity links default to the thing template", () => {
  test("New Link on an entity preselects Thing feedback", async ({ page }) => {
    await page.goto(`${APP_URL}/org/acme/admin/entities`);
    const entity = page
      .getByTestId("entity")
      .filter({ hasText: "Acme Website" });
    await entity.getByRole("button", { name: "New Link" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Template")).toContainText("Thing feedback");
    await dialog.getByLabel("Link Name").fill(`Thing ${run}`);
    await dialog.getByLabel(/Slug/).fill(SLUG);
    await dialog.getByRole("button", { name: "Create" }).click();
    await expect(dialog).toBeHidden({ timeout: 15000 });
    await expect(entity).toContainText(SLUG, { timeout: 15000 });
  });

  test("a visitor answers what worked, then the one change", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const visitor = await context.newPage();
    await visitor.goto(`${APP_URL}/acme/website/${SLUG}`);
    await expect(
      visitor.getByRole("heading", { name: "Give feedback on Acme Website" }),
    ).toBeVisible({ timeout: 15000 });

    const worked = visitor.locator("label", { hasText: /^What worked\?/ });
    const change = visitor.locator("label", {
      hasText: /^What one thing would you change\?/,
    });
    await expect(worked).toBeVisible();
    await expect(change).toBeVisible();
    const workedBox = await worked.boundingBox();
    const changeBox = await change.boundingBox();
    expect(workedBox!.y).toBeLessThan(changeBox!.y);

    await visitor.getByRole("switch").click(); // Submit anonymously
    await visitor
      .getByLabel("What worked?")
      .fill(`The pricing page answered my question ${run}`);
    await visitor.getByRole("radio", { name: "Idea" }).click();
    await visitor.getByRole("button", { name: /submit feedback/i }).click();
    await visitor.waitForURL(new RegExp(`/acme/website/${SLUG}/thanks`), {
      timeout: 20000,
    });
    await context.close();
  });
});
