import { test, expect, type Page } from "@playwright/test";

/**
 * Org distribution report (issue #257). Runs as mike (Acme OWNER).
 * A value created just now has no tagged props, so the report lists it as
 * untagged. The value is deleted again (unreferenced) so other value specs
 * see the seeded list.
 */

const orgSlug = "acme";
const PREFIX = "E2E Report Value";

async function openValuesAdmin(page: Page, baseURL?: string): Promise<void> {
  await page.goto(`${baseURL}/org/${orgSlug}/admin/values`);
  await expect(page.getByRole("heading", { name: "Values" })).toBeVisible({
    timeout: 15000,
  });
}

// Delete every value an earlier attempt of this test created (unreferenced)
async function deleteLeftovers(page: Page): Promise<void> {
  const archived = page.locator("details").filter({ hasText: "Archived" });
  if (await archived.count()) {
    await archived.locator("summary").click();
  }
  const leftovers = page
    .locator("ol > li")
    .filter({ hasText: new RegExp(`^${PREFIX}`) });
  while (await leftovers.count()) {
    const name = (
      await leftovers.first().locator("span.font-medium").innerText()
    ).trim();
    await page.getByRole("button", { name: `Delete ${name}` }).click();
    await page.getByRole("button", { name: /^delete$/i }).click();
    await expect(page.getByRole("dialog")).not.toBeVisible({ timeout: 5000 });
    await expect(page.locator("ol > li").filter({ hasText: name })).toHaveCount(
      0,
      { timeout: 5000 },
    );
  }
}

test.describe("Organization reports", () => {
  test("a new value shows as untagged on the reports page", async ({
    page,
    baseURL,
  }) => {
    await openValuesAdmin(page, baseURL);
    await deleteLeftovers(page);

    const name = `${PREFIX} ${Date.now()}`;
    await page.getByRole("button", { name: /new value/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 5000 });
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByRole("button", { name: "Create Value" }).click();
    await expect(page.getByRole("dialog")).not.toBeVisible({ timeout: 5000 });
    await expect(
      page.getByTestId("active-values").locator(":scope > li").filter({
        hasText: name,
      }),
    ).toBeVisible({ timeout: 5000 });

    // Open Reports from the admin nav
    const adminNav = page.locator("nav").filter({ hasText: "Overview" });
    await adminNav.getByRole("link", { name: "Reports" }).click();
    await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText(/^All members: \d+ of \d+$/)).toBeVisible();
    await expect(page.getByTestId("untagged-values")).toContainText(name);

    // Another period keeps the value listed
    await page.getByRole("link", { name: "30 days" }).click();
    await expect(page).toHaveURL(/[?&]days=30/);
    await expect(
      page.getByText("Values not tagged in the last 30 days"),
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("untagged-values")).toContainText(name);

    // Clean up
    await openValuesAdmin(page, baseURL);
    await deleteLeftovers(page);
  });
});
