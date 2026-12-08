import { test, expect, type Page } from "@playwright/test";

/**
 * Debrief template (#292). Mike (Acme OWNER, the default storage state)
 * creates a link on the seeded entity "Acme Website" with the "Debrief"
 * template. A signed-out visitor sees the four questions in order, cannot
 * submit without "What was intended?", answers the three required ones and
 * lands on /thanks. Once Mike approves it, the entity page shows each answer
 * under its question.
 */

const APP_URL = process.env.PROPSTO_APP_URL ?? "";

const run = Date.now();
const SLUG = `debrief-${run}`;
const INTENDED = `Ship the pricing page by Friday ${run}`;
const HAPPENED = `It shipped Monday after a late copy review ${run}`;
const NEXT = `Book the copy review in the plan ${run}`;

const QUESTIONS = [
  "What was intended?",
  "What actually happened?",
  "Why was there a difference?",
  "What should we do next time?",
];

function pendingCard(page: Page) {
  return page.getByTestId("pending-feedback").filter({ hasText: INTENDED });
}

test.describe.serial("entity debrief template", () => {
  test("Mike creates a Debrief link on an entity", async ({ page }) => {
    await page.goto(`${APP_URL}/org/acme/admin/entities`);
    const entity = page
      .getByTestId("entity")
      .filter({ hasText: "Acme Website" });
    await entity.getByRole("button", { name: "New Link" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Template").click();
    await page.getByRole("option", { name: "Debrief" }).click();
    await expect(dialog.getByLabel("Template")).toContainText("Debrief");
    await dialog.getByLabel("Link Name").fill(`Debrief ${run}`);
    await dialog.getByLabel(/Slug/).fill(SLUG);
    await dialog.getByRole("button", { name: "Create" }).click();
    await expect(dialog).toBeHidden({ timeout: 15000 });
    await expect(entity).toContainText(SLUG, { timeout: 15000 });
  });

  test("a visitor answers the debrief in order", async ({ browser }) => {
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const visitor = await context.newPage();
    await visitor.goto(`${APP_URL}/acme/website/${SLUG}`);
    await expect(
      visitor.getByRole("heading", { name: "Give feedback on Acme Website" }),
    ).toBeVisible({ timeout: 15000 });

    let previousY = -1;
    for (const question of QUESTIONS) {
      const label = visitor.locator("label", {
        hasText: new RegExp(`^${question.replace("?", "\\?")}`),
      });
      await expect(label).toBeVisible();
      const box = await label.boundingBox();
      expect(box!.y).toBeGreaterThan(previousY);
      previousY = box!.y;
    }

    await visitor.getByRole("switch").click(); // Submit anonymously
    await visitor.getByLabel("What actually happened?").fill(HAPPENED);
    await visitor.getByLabel("What should we do next time?").fill(NEXT);
    await visitor.getByRole("button", { name: /submit feedback/i }).click();
    await expect(
      visitor.getByText('"What was intended?" is required'),
    ).toBeVisible();
    await expect(visitor).toHaveURL(new RegExp(`/acme/website/${SLUG}$`));

    await visitor.getByLabel("What was intended?").fill(INTENDED);
    await visitor.getByRole("button", { name: /submit feedback/i }).click();
    await visitor.waitForURL(new RegExp(`/acme/website/${SLUG}/thanks`), {
      timeout: 20000,
    });
    await context.close();
  });

  test("after approval the entity page shows each answer under its question", async ({
    page,
  }) => {
    await page.goto(`${APP_URL}/org/acme/admin/moderation`);
    const card = pendingCard(page);
    await expect(card).toBeVisible({ timeout: 15000 });
    await card.getByRole("button", { name: "Approve" }).click();
    await expect(pendingCard(page)).toHaveCount(0, { timeout: 15000 });

    await page.goto(`${APP_URL}/org/acme/admin/entities`);
    await page
      .getByTestId("entity")
      .filter({ hasText: "Acme Website" })
      .getByRole("link", { name: /Feedback/ })
      .click();
    const item = page
      .getByTestId("entity-feedback")
      .filter({ hasText: INTENDED });
    await expect(item).toBeVisible({ timeout: 15000 });
    for (const [question, answer] of [
      ["What was intended?", INTENDED],
      ["What actually happened?", HAPPENED],
      ["What should we do next time?", NEXT],
    ]) {
      await expect(
        item.getByText(question, { exact: true }).locator("+ p"),
      ).toHaveText(answer!);
    }
  });
});
