import { test, expect, type Page } from "@playwright/test";

/**
 * An org's "do props inform performance reviews?" declaration (#262). Runs as
 * mike, Acme's OWNER and a member giving props to John on his Acme link. Each
 * prop keeps the declaration in force when it was written.
 */

const MAY_INFORM =
  "Acme Inc. has declared that props may be read as input to performance reviews.";
const NOT_USED =
  "Acme Inc. has declared that props are not used in performance reviews.";

type Declaration =
  | "Not declared"
  | "Yes, props may inform reviews"
  | "No, props are not used in reviews";

// Sets Acme's declaration from admin settings and waits for it to stick
async function setDeclaration(
  page: Page,
  baseURL: string | undefined,
  option: Declaration,
): Promise<void> {
  await page.goto(`${baseURL}/org/acme/admin/settings`);
  const card = page
    .locator('[data-slot="card"]')
    .filter({ hasText: "Do props inform performance reviews?" });
  const radio = card.getByRole("radio", { name: option });
  await expect(radio).toBeVisible({ timeout: 15000 });
  await radio.click();
  await Promise.all([
    page.waitForResponse(
      r =>
        r.request().method() === "POST" &&
        r.url().includes("/org/acme/admin/settings"),
    ),
    card.getByRole("button", { name: "Save Changes" }).click(),
  ]);
  await expect(page.getByText("Feedback settings saved")).toBeVisible({
    timeout: 15000,
  });
  await page.reload();
  await expect(card.getByRole("radio", { name: option })).toBeChecked({
    timeout: 15000,
  });
}

test.describe("review declaration: shown when writing, kept on the prop", () => {
  test("the prop keeps the declaration after the admin changes it", async ({
    page,
    baseURL,
  }) => {
    try {
      await setDeclaration(page, baseURL, "Yes, props may inform reviews");
      await page.goto(`${baseURL}/acme/john.doe/john-acme`);
      const notice = page.getByTestId("review-notice");
      await expect(notice).toHaveText(MAY_INFORM, { timeout: 15000 });

      const text = `Review declaration E2E ${Date.now()}`;
      await page.getByLabel(/what did they do/i).fill(text);
      await page.getByRole("button", { name: /submit feedback/i }).click();
      await page.waitForURL(/\/john-acme\/thanks/, { timeout: 20000 });

      await setDeclaration(page, baseURL, "No, props are not used in reviews");

      await page.goto(`${baseURL}/feedback/sent`);
      await page.getByText(text).click();
      await expect(page.getByTestId("review-declaration")).toHaveText(
        "When this was written, Acme Inc. declared that props may inform performance reviews.",
        { timeout: 15000 },
      );

      await page.goto(`${baseURL}/acme/john.doe/john-acme`);
      await expect(page.getByTestId("review-notice")).toHaveText(NOT_USED, {
        timeout: 15000,
      });
    } finally {
      await setDeclaration(page, baseURL, "Not declared");
    }
  });
});
