import { test, expect, type Page } from "@playwright/test";
import { signInByPassword } from "../../auth/utils/auth-methods";

/**
 * Invite lifecycle end to end (pilot readiness gate 1), using the preview outbox
 * (EMAIL_PROVIDER=outbox) to read the invite email back through /api/preview-mail,
 * which only serves mail addressed to the signed-in user (so dana reads her own invite).
 *
 * Runs as mike (Acme OWNER) and invites dana (an acme.com address, not an Acme
 * member: Acme is a Workspace org, so only company addresses can be invited).
 * Note: accepting makes dana an Acme member, so this file is not idempotent on a
 * database that is not reseeded (previews reseed on every build).
 */

const AUTH_URL = process.env.AUTH_URL ?? "";
const APP_URL = process.env.PROPSTO_APP_URL ?? "";
const INVITEE = "dana.price@acme.com";
const INVITER = "mike.ryan@example.com";

async function signInAs(page: Page, email: string): Promise<void> {
  await page.goto(AUTH_URL);
  await signInByPassword(page, email, "P4ssw0rd");
  await page.waitForURL(`${APP_URL}/**`, { timeout: 30000 });
}

async function signInAsInvitee(page: Page): Promise<void> {
  await signInAs(page, INVITEE);
}

async function latestInviteLink(page: Page): Promise<string> {
  const res = await page.request.get(
    `${APP_URL}/api/preview-mail?to=${encodeURIComponent(INVITEE)}`,
  );
  expect(res.ok(), `preview-mail returned ${res.status()}`).toBe(true);
  const emails = (await res.json()) as {
    subject: string;
    html: string;
    createdAt: string;
  }[];
  const invite = emails.find(e => /invited/i.test(e.subject));
  expect(invite, "no invite email in the outbox").toBeTruthy();
  const match = invite!.html.match(/invite\?token=([A-Za-z0-9_-]+)/);
  expect(match, "invite email has no token link").toBeTruthy();
  return `${AUTH_URL}/invite?token=${match![1]}`;
}

test.describe
  .serial("invite: email captured, wrong account refused, right account joins once", () => {
  let inviteUrl = "";

  test("owner invites a non-member and the invite shows as pending", async ({
    page,
    baseURL,
  }) => {
    await page.goto(`${baseURL}/org/acme/admin/members`);
    await page.getByRole("button", { name: "Invite Members" }).click();
    await page.getByLabel("Email addresses").fill(INVITEE);
    await page.getByRole("button", { name: "Send Invites" }).click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 20000 });
    await page.reload();
    await expect(page.getByRole("cell", { name: INVITEE })).toBeVisible({
      timeout: 20000,
    });
  });

  test("the inviter cannot read the invitee's mailbox", async ({ page }) => {
    const res = await page.request.get(
      `${APP_URL}/api/preview-mail?to=${encodeURIComponent(INVITEE)}`,
    );
    expect(res.status()).toBe(404);
  });

  test.describe("as the invitee", () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test("the invitee reads the invite email from her own mailbox", async ({
      page,
    }) => {
      await signInAsInvitee(page);
      inviteUrl = await latestInviteLink(page);
    });
  });

  test("the inviter (wrong account) cannot accept, and GET does not consume the token", async ({
    page,
  }) => {
    await page.goto(inviteUrl);
    await expect(page.getByText("Wrong Account")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Accept invitation" }),
    ).toHaveCount(0);
  });

  test.describe("signed in as the wrong account", () => {
    // Fresh context: signing out here must not touch the shared owner session.
    test.use({ storageState: { cookies: [], origins: [] } });

    test("switching account signs out and returns to the invite", async ({
      page,
    }) => {
      await signInAs(page, INVITER);

      await page.goto(inviteUrl);
      await expect(page.getByText("Wrong Account")).toBeVisible();
      await page
        .getByRole("button", { name: "Sign out and switch account" })
        .click();

      // Signed out, the invite sends the visitor to sign in and back again
      await expect(page.getByLabel("email")).toBeVisible({ timeout: 30000 });
      await signInByPassword(page, INVITEE, "P4ssw0rd");
      await expect(
        page.getByRole("heading", { name: /Join Acme/ }),
      ).toBeVisible({ timeout: 30000 });
    });
  });

  test.describe("as the invitee, again", () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    // The whole first-run path (#229): invite link signed out → sign-in →
    // accept → first props given to a colleague, seen in Feedback Sent.
    test("from the invite link: sign in, accept once, give a first props", async ({
      page,
    }) => {
      // Signed out, the invite link sends the visitor to sign in and back
      await page.goto(inviteUrl);
      await expect(page.getByLabel("email")).toBeVisible({ timeout: 30000 });
      await signInByPassword(page, INVITEE, "P4ssw0rd");
      await expect(
        page.getByRole("heading", { name: /Join Acme/ }),
      ).toBeVisible({ timeout: 30000 });
      await page.getByRole("button", { name: "Accept invitation" }).click();
      await page.waitForURL(`${APP_URL}/**`, { timeout: 30000 });

      // now a member: the acme admin area is still closed to a MEMBER, but the org is joined
      await page.goto(inviteUrl);
      await expect(page.getByText("Invitation No Longer Valid")).toBeVisible();

      // Joining gave her a link to receive Acme feedback on
      await page.goto(`${APP_URL}/links`);
      await expect(page.getByText("Dana at Acme")).toBeVisible({
        timeout: 15000,
      });

      // First props: Acme forms are members-only, so this only works once joined
      const props = `First props from the invite path ${Date.now()}`;
      await page.goto(`${APP_URL}/acme/john.doe/john-acme`);
      await page
        .getByLabel(/what do you appreciate about this person/i)
        .fill(props);
      await page.getByRole("button", { name: /submit feedback/i }).click();
      await page.waitForURL(/\/thanks/, { timeout: 20000 });

      await page.goto(`${APP_URL}/feedback/sent`);
      await expect(page.getByText(props)).toBeVisible({ timeout: 15000 });
    });
  });
});
