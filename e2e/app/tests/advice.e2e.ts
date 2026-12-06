import { test, expect } from "@playwright/test";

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

test.describe("Ask for advice", () => {
  test("an advice answer stays private to the person who asked", async ({
    page,
    browser,
    baseURL,
  }) => {
    const stamp = Date.now();
    const topic = `the launch ${stamp}`;
    const linkName = `Advice on ${topic}`;
    const answer = `Share the rollout plan a week earlier ${stamp}`;

    // The signed-in recipient (Mike) asks for advice from the links page
    await page.goto(`${baseURL}/links`);
    await page.getByRole("link", { name: /ask for advice/i }).click();
    await expect(
      page.getByRole("heading", { name: /ask for advice/i }),
    ).toBeVisible({ timeout: 15000 });
    await page.getByLabel(/what do you want advice on/i).fill(topic);
    await page.getByRole("button", { name: /create advice link/i }).click();
    await page.waitForURL(/\/links\/?(?:\?|$)/, { timeout: 20000 });

    // The new link is hidden from the public profile and is shared by hand
    const card = page
      .locator('[data-slot="card"]')
      .filter({ hasText: linkName });
    await expect(card).toBeVisible({ timeout: 15000 });
    await expect(card.getByText("Hidden")).toBeVisible();
    await card.getByRole("button", { name: /actions/i }).click();
    const publicPath = await page
      .getByRole("menuitem", { name: /open link/i })
      .getAttribute("href");
    expect(publicPath).toBeTruthy();
    await page.keyboard.press("Escape");

    // Someone without an account answers the single question
    const giverContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const giver = await giverContext.newPage();
    await giver.goto(new URL(publicPath!, baseURL).href);
    // The giver is told the input was requested, with a perspective cue
    await expect(
      giver.getByRole("heading", { name: /mike asked for your advice/i }),
    ).toBeVisible({ timeout: 15000 });
    await expect(giver.getByText(linkName).first()).toBeVisible();
    await expect(giver.getByTestId("advice-cue")).toHaveText(
      "If you were in their place, would you want to know?",
    );
    await giver
      .getByLabel(/what is one thing i could do differently next time/i)
      .fill(answer);
    await giver.getByRole("button", { name: /submit feedback/i }).click();
    await giver.waitForURL(/\/thanks/, { timeout: 20000 });

    // The profile never lists the advice link, signed out
    await giver.goto(`${baseURL}/mikeryan`);
    await expect(giver.getByText("Feedback Links")).toBeVisible({
      timeout: 15000,
    });
    await expect(giver.getByText(linkName)).toHaveCount(0);
    await expect(giver.getByText(answer)).toHaveCount(0);
    await giverContext.close();

    // The answer is listed under Advice
    await page.goto(`${baseURL}/feedback?type=advice`);
    await expect(
      page.getByRole("heading", { name: /advice received/i }),
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(answer).first()).toBeVisible({
      timeout: 15000,
    });

    // ...and not in the default received list
    await page.goto(`${baseURL}/feedback`);
    await expect(
      page.getByRole("heading", { name: /feedback received/i }),
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(answer)).toHaveCount(0);
  });

  test("an ordinary props link is not framed as a request", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const giver = await context.newPage();
    await giver.goto(`${baseURL}/mikeryan/mike-props`);
    await expect(
      giver.getByRole("heading", { name: /give feedback to mike/i }),
    ).toBeVisible({ timeout: 15000 });
    await expect(giver.getByTestId("advice-cue")).toHaveCount(0);
    await context.close();
  });
});
