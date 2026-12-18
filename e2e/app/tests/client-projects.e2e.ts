import { test, expect } from "@playwright/test";
import { signedInPage } from "../../auth/utils/auth-methods";
import { closeDb, hasDbUrl, latestOutboxLink } from "../../auth/utils/db";

/**
 * Clients and projects, on the seeded agency Harbor Studio (see seed.ts):
 * - Tidewater: a PUBLIC client open to feedback from signed-in outsiders,
 *   with projects Tidewater App (Dev), Tidewater Site (Sam) and the closed
 *   Tidewater Pilot (Dev). Sam is also on the client itself.
 * - Kestrel: a members-only client that takes no outside feedback (Omar).
 * - People team: an internal team (Nina). Olga, the OWNER, is in no group.
 * Harbor keeps outside feedback off org-wide and declares that props may
 * inform reviews, so its admin Feedback page is open and holds seeded props.
 * It lets leads read their clients' and projects' feedback: Sam leads Tidewater.
 */

const APP_URL = process.env.PROPSTO_APP_URL ?? "";
const OWNER = "olga.reyes@harbor.dev";
const text = `The app handover was painless ${Date.now()}`;

test.describe.serial("clients and projects", () => {
  test("signed out: the org lists its public client, whose page lists projects and their people, not the rest of the staff", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();
    await page.goto(`${APP_URL}/harbor`);
    const clients = page.getByTestId("org-clients");
    await expect(
      clients.getByRole("link", { name: /Tidewater/ }),
    ).toHaveAttribute("href", "/harbor/tidewater", { timeout: 15000 });
    // Kestrel is for members' eyes only
    await expect(clients.getByText("Kestrel")).toHaveCount(0);

    await page.goto(`${APP_URL}/harbor/tidewater`);
    await expect(
      page.getByRole("heading", { name: "Tidewater", exact: true }),
    ).toBeVisible({ timeout: 15000 });
    const projects = page.getByTestId("subgroups");
    await expect(
      projects.getByRole("heading", { name: "Projects" }),
    ).toBeVisible();
    await expect(
      projects.getByRole("link", { name: /Tidewater Pilot/ }),
    ).toContainText("Closed");
    // Dev is on projects only: the client page lists him with them
    await expect(page.getByRole("link", { name: /Dev Patel/ })).toContainText(
      "Tidewater App",
    );
    // Harbor takes no outside feedback org-wide, so no staff list for outsiders
    await expect(page.getByTestId("also-at-org")).toHaveCount(0);
    await context.close();
  });

  test("a signed-in outsider writes to the client's people as a client, and to nobody else", async ({
    browser,
  }) => {
    const client = await signedInPage(browser);
    // Omar's client takes no outside feedback
    await client.goto(`${APP_URL}/harbor/omar.diaz/omar-harbor`);
    await expect(
      client.getByText(
        "Only members of this organization can give feedback here",
      ),
    ).toBeVisible({ timeout: 15000 });

    await client.goto(`${APP_URL}/harbor/dev.patel/dev-harbor`);
    await expect(client.getByLabel(/how do you know their work/i)).toHaveValue(
      "CLIENT",
      { timeout: 15000 },
    );
    await client.getByLabel(/what did they do/i).fill(text);
    await client.getByRole("button", { name: /submit feedback/i }).click();
    await client.waitForURL(/\/dev-harbor\/thanks/, { timeout: 20000 });

    // A closed project's team link takes nothing; an open one shows the form
    await client.goto(`${APP_URL}/harbor/tidewater-pilot/team`);
    await expect(
      client.getByText("This project is closed and takes no more feedback"),
    ).toBeVisible({ timeout: 15000 });
    await client.goto(`${APP_URL}/harbor/tidewater-app/team`);
    await expect(client.getByLabel(/how do you know their work/i)).toHaveValue(
      "CLIENT",
      { timeout: 15000 },
    );
    await client.context().close();
  });

  test("a brand-new client signs up from the link, is onboarded, and lands back on it", async ({
    browser,
  }) => {
    // The magic link is read from the outbox table
    test.skip(!hasDbUrl, "needs DATABASE_URL");
    const email = `new.client.${Date.now()}@example.com`;
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();
    await page.goto(`${APP_URL}/harbor/dev.patel/dev-harbor`);
    await page.getByRole("link", { name: "Sign in to continue" }).click();
    await page.getByPlaceholder("Email").fill(email);
    await page
      .getByRole("button", { name: "Continue with magic link" })
      .click();
    await expect(page.getByText("Check your email")).toBeVisible({
      timeout: 15000,
    });
    const link = await latestOutboxLink(email, /callback\/email/);
    await closeDb();
    expect(link).toBeTruthy();
    await page.goto(link ?? "");

    // No account yet: onboarding first, with the way back kept
    await page.waitForURL(/\/welcome/, { timeout: 20000 });
    await page.getByLabel(/first name/i).fill("Nora");
    await page.getByLabel(/lastname/i).fill("Newclient");
    await page.getByLabel(/date of birth/i).fill("1990-05-05");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.waitForURL(/step=account/, { timeout: 20000 });
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("button", { name: /go to dashboard/i }).click();

    await page.waitForURL(/\/harbor\/dev\.patel\/dev-harbor$/, {
      timeout: 20000,
    });
    await expect(page.getByLabel(/how do you know their work/i)).toHaveValue(
      "CLIENT",
      { timeout: 15000 },
    );
    await context.close();
  });

  test("the admin finds it waiting for approval; members see the rest of the staff on the client page", async ({
    browser,
  }) => {
    const olga = await signedInPage(browser, OWNER);
    await olga.goto(`${APP_URL}/org/harbor/admin/moderation`);
    await expect(
      olga.getByTestId("pending-feedback").filter({ hasText: text }),
    ).toBeVisible({ timeout: 15000 });

    await olga.goto(`${APP_URL}/harbor/tidewater`);
    const alsoAt = olga.getByTestId("also-at-org");
    await expect(
      alsoAt.getByRole("heading", { name: "Also at Harbor Studio" }),
    ).toBeVisible({ timeout: 15000 });
    // The internal team and the people in no group; not the client's own
    // people, and not those on another client
    await expect(alsoAt.getByRole("link", { name: /Nina Cho/ })).toBeVisible();
    await expect(
      alsoAt.getByRole("link", { name: /Olga Reyes/ }),
    ).toBeVisible();
    await expect(alsoAt.getByRole("link", { name: /Dev Patel/ })).toHaveCount(
      0,
    );
    await expect(alsoAt.getByRole("link", { name: /Omar Diaz/ })).toHaveCount(
      0,
    );
    await olga.context().close();
  });

  test("the admin reads feedback by client: the filter keeps only props to people then on it", async ({
    browser,
  }) => {
    const olga = await signedInPage(browser, OWNER);
    await olga.goto(`${APP_URL}/org/harbor/admin/feedback`);
    const list = olga.getByTestId("org-feedback-list");
    await expect(list.getByText(/Kestrel audit prep/)).toBeVisible({
      timeout: 15000,
    });
    await expect(list.getByText(/Tidewater release pipeline/)).toBeVisible();

    const filter = olga.getByTestId("org-feedback-project-filter");
    await filter.getByLabel("Client or project").selectOption("Tidewater");
    await filter.getByRole("button", { name: "Filter" }).click();
    await olga.waitForURL(/project=Tidewater/, { timeout: 15000 });
    await expect(list.getByText(/Tidewater release pipeline/)).toBeVisible({
      timeout: 15000,
    });
    await expect(list.getByText(/Kestrel audit prep/)).toHaveCount(0);
    await expect(list.getByText(/hiring loop/)).toHaveCount(0);

    // The filter carries over to the anonymous list, which names no giver
    await olga.getByRole("link", { name: "Anonymous", exact: true }).click();
    await olga.waitForURL(/view=anonymous/, { timeout: 15000 });
    await expect(olga).toHaveURL(/project=Tidewater/);
    await expect(list.getByText(/code reviews are thorough/)).toBeVisible({
      timeout: 15000,
    });
    await olga.context().close();
  });

  test("a lead reads feedback to the people on the client they lead, and nobody else's", async ({
    browser,
  }) => {
    const sam = await signedInPage(browser, "sam.lee@harbor.dev");
    await sam.goto(`${APP_URL}/org/harbor`);
    await sam
      .getByRole("link", { name: "Feedback to your projects" })
      .click({ timeout: 15000 });
    await sam.waitForURL(/\/org\/harbor\/feedback/, { timeout: 15000 });
    const list = sam.getByTestId("org-feedback-list");
    await expect(list.getByText(/Tidewater release pipeline/)).toBeVisible({
      timeout: 15000,
    });
    await expect(list.getByText(/Kestrel audit prep/)).toHaveCount(0);
    await expect(list.getByText(/hiring loop/)).toHaveCount(0);

    // Anonymous feedback to those people is theirs to read too, with no giver
    await sam.getByRole("link", { name: "Anonymous", exact: true }).click();
    await sam.waitForURL(/view=anonymous/, { timeout: 15000 });
    await expect(list.getByText(/code reviews are thorough/)).toBeVisible({
      timeout: 15000,
    });

    // The admin's page stays closed to a lead, and a member who leads no
    // client or project has no such page
    await sam.goto(`${APP_URL}/org/harbor/admin/feedback`);
    await expect(sam).toHaveURL(/\/org\/harbor$/, { timeout: 15000 });
    await sam.context().close();

    const omar = await signedInPage(browser, "omar.diaz@harbor.dev");
    await omar.goto(`${APP_URL}/org/harbor/feedback`);
    await expect(omar.getByText("Page not found")).toBeVisible({
      timeout: 15000,
    });
    await expect(omar.getByTestId("org-feedback-list")).toHaveCount(0);
    await omar.context().close();
  });

  test("the admin marks a group, opens it to clients, closes and reopens a project", async ({
    browser,
  }) => {
    const olga = await signedInPage(browser, OWNER);
    await olga.goto(`${APP_URL}/org/harbor/admin/groups`);
    const row = (name: string) =>
      olga.getByRole("row").filter({ hasText: name });
    await expect(
      row("Tidewater Site").getByText("Project", { exact: true }),
    ).toBeVisible({ timeout: 15000 });
    await expect(
      row("Kestrel").getByText("Client", { exact: true }),
    ).toBeVisible();
    await expect(
      row("People team").getByText("Client", { exact: true }),
    ).toHaveCount(0);

    // The dialog: marking the internal team offers the outside-feedback box;
    // a project of a marked client follows it and cannot be changed
    await row("People team").getByRole("button", { name: "Actions" }).click();
    await olga.getByRole("menuitem", { name: "Edit" }).click();
    const dialog = olga.getByRole("dialog");
    const outside = dialog.getByLabel(
      "Clients can give feedback to its people",
    );
    await expect(outside).toHaveCount(0);
    await dialog.getByLabel("Client or project").click();
    await expect(outside).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();

    await row("Tidewater Site")
      .getByRole("button", { name: "Actions" })
      .click();
    await olga.getByRole("menuitem", { name: "Edit" }).click();
    await expect(dialog.getByLabel("Client or project")).toBeDisabled();
    await expect(
      dialog.getByLabel("Clients can give feedback to its people"),
    ).toBeDisabled();
    await dialog.getByRole("button", { name: "Cancel" }).click();

    // Close, see it on the public page, reopen
    await row("Tidewater Site")
      .getByRole("button", { name: "Actions" })
      .click();
    await olga.getByRole("menuitem", { name: "Close" }).click();
    await expect(
      row("Tidewater Site").getByText("Closed", { exact: true }),
    ).toBeVisible({ timeout: 15000 });

    await olga.goto(`${APP_URL}/harbor/tidewater-site`);
    await expect(olga.getByTestId("group-closed")).toBeVisible({
      timeout: 15000,
    });

    await olga.goto(`${APP_URL}/org/harbor/admin/groups`);
    await row("Tidewater Site")
      .getByRole("button", { name: "Actions" })
      .click();
    await olga.getByRole("menuitem", { name: "Reopen" }).click();
    await expect(
      row("Tidewater Site").getByText("Closed", { exact: true }),
    ).toHaveCount(0, { timeout: 15000 });
    await olga.context().close();
  });
});
