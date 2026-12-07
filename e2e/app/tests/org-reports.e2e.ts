import { test, expect } from "@playwright/test";

/**
 * Org distribution report (issue #257) and its activity card (issue #260).
 * Runs as mike (Acme OWNER).
 * Read-only: the scenario that creates a value and finds it untagged lives in
 * org-values.e2e.ts, serial with the other tests that change Acme's values.
 */

const orgSlug = "acme";

test.describe("Organization reports", () => {
  test("admin opens Reports from the admin nav and switches the period", async ({
    page,
    baseURL,
  }) => {
    await page.goto(`${baseURL}/org/${orgSlug}/admin`);
    const adminNav = page.locator("nav").filter({ hasText: "Overview" });
    await adminNav.getByRole("link", { name: "Reports" }).click();

    await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible({
      timeout: 15000,
    });
    await expect(
      page.getByText("Members with no props received in the last 90 days"),
    ).toBeVisible();
    await expect(page.getByText(/^All members: \d+ of \d+$/)).toBeVisible();
    const activity = page.getByTestId("activity-report");
    await expect(activity).toContainText(
      /Members who gave props in the last 30 days: \d+ of \d+/,
    );
    await expect(activity).toContainText(
      "Median days from joining to first props given",
    );
    await expect(activity).toContainText(
      "Median distinct givers per recipient, last 90 days",
    );
    // Seeded Acme values exist, so the untagged-values card is shown
    await expect(page.getByTestId("untagged-values")).toBeVisible();

    await page.getByRole("link", { name: "30 days" }).click();
    await expect(page).toHaveURL(/[?&]days=30/);
    await expect(
      page.getByText("Values not tagged in the last 30 days"),
    ).toBeVisible({ timeout: 15000 });
  });
});
