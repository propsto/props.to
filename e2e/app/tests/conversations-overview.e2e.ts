import { test, expect } from "@playwright/test";

/**
 * Admin conversations overview (issue #274). Runs as mike (Acme OWNER).
 * Read-only: counts only, and no conversation is opened here.
 */

const orgSlug = "acme";

test.describe("Conversations overview", () => {
  test("admin opens Conversations from the admin nav and sees counts", async ({
    page,
    baseURL,
  }) => {
    // conversations.e2e.ts runs in parallel and briefly turns conversations
    // off for Acme (the link is hidden and the page 404s); retry until it is
    // back on rather than failing on that window.
    await expect(async () => {
      await page.goto(`${baseURL}/org/${orgSlug}/admin`);
      const adminNav = page.locator("nav").filter({ hasText: "Overview" });
      await adminNav
        .getByRole("link", { name: "Conversations" })
        .click({ timeout: 5000 });
      await expect(page).toHaveURL(/\/admin\/conversations$/);
      await expect(
        page.getByRole("heading", { name: "Conversations", exact: true }),
      ).toBeVisible({ timeout: 15000 });
    }).toPass({ timeout: 90000 });
    await expect(
      page.getByText(
        "Counts only. This page never lists members and is not a score.",
      ),
    ).toBeVisible();
    await expect(
      page.getByTestId("conversation-overview-summary"),
    ).toContainText(/\d+ opened/);
    await expect(page.getByRole("heading", { name: "By lead" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "By group" })).toBeVisible();
  });
});
