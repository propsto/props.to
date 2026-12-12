import { test, expect } from "@playwright/test";
import { signedInPage } from "../../auth/utils/auth-methods";

// Track JavaScript errors to catch client-side issues early
let jsErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  jsErrors = [];
  page.on("pageerror", error => {
    jsErrors.push(error.message);
  });
});

test.afterEach(async ({}, testInfo) => {
  if (testInfo.status === "passed" && jsErrors.length > 0) {
    throw new Error(`Client-side errors detected:\n${jsErrors.join("\n")}`);
  }
  if (jsErrors.length > 0) {
    console.log("JS errors during test:", jsErrors);
  }
});

test.describe("Ask a client", () => {
  test("a client signs in and answers the one question", async ({
    page,
    browser,
    baseURL,
  }) => {
    const answer = `The new booking flow cut our no-shows ${Date.now()}`;

    // The signed-in user (Mike) opens the client page from the links page
    await page.goto(`${baseURL}/links`);
    await page.getByRole("link", { name: /ask a client/i }).click();
    await expect(
      page.getByRole("heading", { name: /ask a client/i }),
    ).toBeVisible({ timeout: 15000 });

    // One click creates the link; a rerun on the same data reuses it
    const message = page.getByLabel(/message to send/i);
    const create = page.getByRole("button", { name: /create my client link/i });
    await expect(message.or(create)).toBeVisible({ timeout: 15000 });
    if (await create.isVisible()) await create.click();
    await expect(message).toHaveValue(/https?:\/\/\S+/, { timeout: 15000 });
    await expect(
      page.getByRole("button", { name: /copy message/i }),
    ).toBeVisible();
    const url = (await message.inputValue()).match(/https?:\/\/\S+/)![0];

    // Opening the page again reuses the same link
    await page.goto(`${baseURL}/links/client`);
    await expect(page.getByLabel(/message to send/i)).toHaveValue(
      new RegExp(url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      { timeout: 15000 },
    );

    // Signed out, the client is asked to sign in before the question shows
    const signedOut = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const anon = await signedOut.newPage();
    await anon.goto(url);
    await expect(anon.getByText("Sign in to give feedback")).toBeVisible({
      timeout: 15000,
    });
    await expect(
      anon.getByRole("link", { name: "Sign in to continue" }),
    ).toBeVisible();
    await expect(
      anon.getByRole("button", { name: /submit feedback/i }),
    ).toHaveCount(0);
    await signedOut.close();

    // Signed in, the client answers the single question and reaches /thanks
    const giver = await signedInPage(browser);
    await giver.goto(url);
    await giver
      .getByLabel(/what difference did their work make to you/i)
      .fill(answer);
    await giver.getByRole("button", { name: /submit feedback/i }).click();
    await giver.waitForURL(/\/thanks/, { timeout: 20000 });
    await giver.context().close();

    // The prop lands in the owner's received feedback
    await page.goto(`${baseURL}/feedback`);
    await expect(page.getByText(answer).first()).toBeVisible({
      timeout: 15000,
    });
  });
});
