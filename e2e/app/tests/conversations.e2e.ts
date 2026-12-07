import { test, expect, type Browser, type Page } from "@playwright/test";
import { signInByPassword } from "../../auth/utils/auth-methods";

/**
 * Process layer (feedback layers plan, P2). Seed: John administers Acme's
 * Marketing group and Jane is in it, so John leads Jane. Mike (OWNER, the
 * default storage state) and Bob (ADMIN) are the admins People/Ops map to.
 * Rita is a plain member who leads nobody.
 *
 * The lead opens a conversation and escalates it, the subject reads the shared
 * notes but never the internal one and gets an email, the admins get the
 * escalation email and see everything, and a non-lead gets 404.
 */

const AUTH_URL = process.env.AUTH_URL ?? "";
const APP_URL = process.env.PROPSTO_APP_URL ?? "";
const PASSWORD = "P4ssw0rd";
const LEAD = "john.doe@acme.com";
const SUBJECT = "jane.smith@acme.com";
const OUTSIDER = "rita.stone@acme.com";
const ADMIN = "mike.ryan@example.com";
const SUBJECT_PAGE = `${APP_URL}/org/acme/people/janesmith/conversations`;

const run = Date.now();
const SHARED_NOTE = `Missed the standup twice this week without notice ${run}`;
const INTERNAL_NOTE = `internal-only-${run}`;
const REPEATED_NOTE = `Still missing standups, review in two weeks ${run}`;
const CONSEQUENCE = `A final conversation with People ${run}`;
const MEMBER_REPLY = `I was covering the on-call rotation those days ${run}`;
const STANDARD = `Team working agreement ${run}`;
const CHANGE_EXPECTED = `Post in the team channel before missing a standup ${run}`;
const SUPPORT_OFFERED = `A shared on-call calendar set up with you ${run}`;

async function signedIn(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext({
    storageState: { cookies: [], origins: [] },
  });
  const page = await context.newPage();
  await page.goto(AUTH_URL);
  await signInByPassword(page, email, PASSWORD);
  await page.waitForURL(`${APP_URL}/**`, { timeout: 30000 });
  return page;
}

async function outbox(
  page: Page,
  to: string,
): Promise<{ subject: string; html: string }[]> {
  const res = await page.request.get(
    `${APP_URL}/api/preview-mail?to=${encodeURIComponent(to)}`,
  );
  expect(res.ok(), `preview-mail returned ${res.status()}`).toBe(true);
  return (await res.json()) as { subject: string; html: string }[];
}

test.describe
  .serial("conversations: lead opens, subject reads, admins notified", () => {
  test("lead reaches a member from the org page and opens a conversation", async ({
    browser,
  }) => {
    const john = await signedIn(browser, LEAD);
    await john.goto(`${APP_URL}/org/acme`);
    await john
      .getByTestId("led-members")
      .getByRole("link", { name: "Conversations" })
      .first()
      .click();
    await expect(
      john.getByRole("heading", { name: "Conversations about Jane Smith" }),
    ).toBeVisible({ timeout: 15000 });

    // First use: who is mailed when, and who reads the internal notes
    const notice = john.getByTestId("conversations-notice");
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("emailed at every step");
    await expect(notice).toContainText(
      "Org owners and admins are also emailed from the step “Repeated without change” on",
    );
    await expect(notice).toContainText("internal notes included");

    await john.getByRole("button", { name: "Open conversation" }).click();
    const dialog = john.getByRole("dialog");
    await expect(dialog).toBeVisible();
    // Triage first: an honest mistake is talked through, never recorded
    await dialog
      .getByLabel("What is this about?")
      .selectOption({ label: "An honest mistake" });
    await expect(
      dialog.getByText("Honest mistakes need support, not a record."),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Open", exact: true }),
    ).toHaveCount(0);
    await expect(dialog.getByLabel("What the member hears")).toHaveCount(0);
    await dialog
      .getByLabel("What is this about?")
      .selectOption({ label: "Conduct" });
    await dialog.getByLabel("Value").selectOption({ label: "Candor" });
    // A lead cannot record the final step
    await expect(
      dialog.getByLabel("Stage").locator("option", { hasText: "Final" }),
    ).toHaveCount(0);
    await dialog.getByLabel("Policy or written standard").fill(STANDARD);
    await dialog.getByLabel("What the member hears").fill(SHARED_NOTE);
    await dialog.getByLabel("Internal note").fill(INTERNAL_NOTE);
    await dialog.getByRole("button", { name: "Open", exact: true }).click();
    await expect(dialog).not.toBeVisible({ timeout: 10000 });

    const card = john
      .getByTestId("conversation")
      .filter({ hasText: SHARED_NOTE });
    await expect(card).toBeVisible({ timeout: 15000 });
    await expect(card.getByText(INTERNAL_NOTE)).toBeVisible();
    await expect(card.getByText("Candor")).toBeVisible();
    await expect(card.getByText("Direct feedback")).toBeVisible();
    await expect(card.getByText(`Standard: ${STANDARD}`)).toBeVisible();
    await expect(card.getByText("Conduct", { exact: true })).toBeVisible();

    // Escalate: second step with a review date and a consequence
    await card.getByRole("button", { name: "Add step" }).click();
    const stepDialog = john.getByRole("dialog");
    await stepDialog
      .getByLabel("Stage")
      .selectOption({ label: "Repeated without change" });
    await stepDialog.getByLabel("What the member hears").fill(REPEATED_NOTE);
    await stepDialog.getByLabel("When it happened").fill("2026-01-12");
    await stepDialog.getByLabel("Support offered").fill(SUPPORT_OFFERED);
    await stepDialog
      .getByLabel("We talked about this in person or on a call")
      .check();
    await stepDialog.getByLabel("Review date").fill("2030-01-15");
    await stepDialog.getByLabel("Current until").fill("2031-06-17");
    await stepDialog.getByLabel("If nothing changes").fill(CONSEQUENCE);
    // From the second stage on, the change expected is required
    await stepDialog.getByRole("button", { name: "Add", exact: true }).click();
    await expect(
      john.getByText(
        'The change expected is required from the step "Repeated without change" on',
      ),
    ).toBeVisible({ timeout: 10000 });
    await expect(stepDialog).toBeVisible();
    await stepDialog.getByLabel("Change expected").fill(CHANGE_EXPECTED);
    await stepDialog.getByRole("button", { name: "Add", exact: true }).click();
    await expect(stepDialog).not.toBeVisible({ timeout: 10000 });
    await expect(card.getByText(REPEATED_NOTE)).toBeVisible({ timeout: 15000 });
    await expect(card.getByText("Repeated without change")).toBeVisible();
    // The picked day itself, not the day before in a timezone west of UTC
    await expect(card.getByText(/Review date: .*\b15\b/)).toBeVisible();
    await expect(card.getByText(/Happened on: .*\b12\b/)).toBeVisible();
    await expect(card.getByText("Talked in person first: Yes")).toBeVisible();
    // The picked current-until day; the first step got its stage default
    await expect(card.getByText(/Current until: .*2031/)).toBeVisible();
    await john.context().close();
  });

  test("subject sees the shared notes, never the internal note, and got the email", async ({
    browser,
  }) => {
    const jane = await signedIn(browser, SUBJECT);
    await jane.goto(`${APP_URL}/`);
    // Conversations sit in their own sidebar group, apart from props
    await jane
      .getByTestId("conversations-nav")
      .getByRole("link", { name: "Conversations" })
      .click();
    await expect(
      jane.getByRole("heading", { name: "Conversations" }),
    ).toBeVisible({ timeout: 15000 });

    // First use: the notice says she reads shared parts only, then stays dismissed
    const notice = jane.getByTestId("conversations-notice");
    await expect(notice).toContainText("never the internal notes");
    await notice.getByRole("button", { name: "Got it" }).click();
    await expect(notice).toHaveCount(0);
    await jane.reload();
    await expect(
      jane.getByRole("heading", { name: "Conversations" }),
    ).toBeVisible({ timeout: 15000 });
    await expect(notice).toHaveCount(0);
    const card = jane
      .getByTestId("conversation")
      .filter({ hasText: SHARED_NOTE });
    await expect(card).toBeVisible();
    await expect(card.getByText(REPEATED_NOTE)).toBeVisible();
    await expect(card.getByText(CONSEQUENCE)).toBeVisible();
    await expect(
      card.getByText(`Change expected: ${CHANGE_EXPECTED}`),
    ).toBeVisible();
    await expect(
      card.getByText(`Support offered: ${SUPPORT_OFFERED}`),
    ).toBeVisible();
    await expect(card.getByText(`Standard: ${STANDARD}`)).toBeVisible();
    await expect(card.getByText("Conduct", { exact: true })).toBeVisible();
    await expect(card.getByText(/Current until: .*2031/)).toBeVisible();
    await expect(jane.getByText(INTERNAL_NOTE)).toHaveCount(0);

    // She marks the first step as read and keeps one reply with it
    const step = card.getByRole("listitem").filter({ hasText: SHARED_NOTE });
    await expect(
      step.getByText("Marking a step as read does not mean you agree with it."),
    ).toBeVisible();
    await step.getByRole("button", { name: "I have read this" }).click();
    await expect(step.getByText(/You marked this as read on/)).toBeVisible({
      timeout: 15000,
    });
    await step.getByLabel("Your reply").fill(MEMBER_REPLY);
    await step.getByRole("button", { name: "Save reply" }).click();
    await expect(step.getByText(MEMBER_REPLY)).toBeVisible({ timeout: 15000 });
    await expect(step.getByLabel("Your reply")).toHaveCount(0);
    // Both are kept after a reload
    await jane.reload();
    await expect(step.getByText(MEMBER_REPLY)).toBeVisible({ timeout: 15000 });
    await expect(step.getByText(/You marked this as read on/)).toBeVisible();
    await expect(step.getByRole("button", { name: "Save reply" })).toHaveCount(
      0,
    );

    // The lead's page about her is not hers to open
    await jane.goto(SUBJECT_PAGE);
    await expect(jane.getByTestId("conversation-no-access")).toBeVisible();

    const emails = await outbox(jane, SUBJECT);
    const stepMails = emails.filter(e =>
      /conversation about your work/i.test(e.subject),
    );
    expect(
      stepMails.length,
      "no conversation emails for the subject",
    ).toBeGreaterThanOrEqual(2);
    for (const mail of stepMails) {
      // Conversation mail never reads like recognition
      expect(mail.subject).not.toMatch(/props|feedback/i);
      expect(mail.html).not.toContain(INTERNAL_NOTE);
      expect(mail.html).not.toContain(SHARED_NOTE);
    }
    await jane.context().close();
  });

  test("admin got the escalation email, sees the internal note, resolves, audit lists it", async ({
    page,
  }) => {
    await page.goto(`${APP_URL}/org/acme/admin/members`);
    await page
      .getByRole("link", { name: "Conversations about Jane Smith" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Conversations about Jane Smith" }),
    ).toBeVisible({ timeout: 15000 });
    const card = page
      .getByTestId("conversation")
      .filter({ hasText: SHARED_NOTE });
    await expect(card.getByText(INTERNAL_NOTE)).toBeVisible();
    // Jane's reply and her read mark show under the step
    const step = card.getByRole("listitem").filter({ hasText: SHARED_NOTE });
    await expect(step.getByText(MEMBER_REPLY)).toBeVisible();
    await expect(step.getByText("Reply from Jane Smith")).toBeVisible();
    await expect(
      step.getByText(/Marked as read by Jane Smith on/),
    ).toBeVisible();
    // An admin may record the final step
    await card.getByRole("button", { name: "Add step" }).click();
    await expect(
      page.getByRole("dialog").getByLabel("Stage").locator("option", {
        hasText: "Final conversation",
      }),
    ).toHaveCount(1);
    await page.keyboard.press("Escape");

    const emails = await outbox(page, ADMIN);
    expect(
      emails.some(e => /recurring problem with jane smith/i.test(e.subject)),
      "no escalation email for the admin",
    ).toBe(true);

    await card
      .getByRole("button", { name: "Resolve: back in good standing" })
      .click();
    await expect(
      card.getByText("Resolved: back in good standing", { exact: true }),
    ).toBeVisible({ timeout: 15000 });
    await expect(
      card.getByText(/^Resolved on .+: back in good standing$/),
    ).toBeVisible();
    await expect(card.getByRole("button", { name: "Add step" })).toHaveCount(0);

    await page.goto(`${APP_URL}/org/acme/admin/audit`);
    await expect(page.getByText("Conversation opened").first()).toBeVisible();
    await expect(
      page.getByText("Conversation step added").first(),
    ).toBeVisible();
    await expect(page.getByText("Conversation resolved").first()).toBeVisible();
  });

  test("a member who leads nobody gets the no-access screen on the lead page", async ({
    browser,
  }) => {
    const rita = await signedIn(browser, OUTSIDER);
    await rita.goto(SUBJECT_PAGE);
    await expect(rita.getByTestId("conversation-no-access")).toBeVisible();
    await rita.context().close();
  });

  test("an admin turns conversations off: the lead gets 404 and no link shows, then back on", async ({
    page,
    browser,
  }) => {
    try {
      await setConversations(page, false);

      // The member row has no Conversations link
      await page.goto(`${APP_URL}/org/acme/admin/members`);
      await expect(
        page.getByRole("cell", { name: /jane\.smith@acme\.com/ }),
      ).toBeVisible({ timeout: 15000 });
      await expect(
        page.getByRole("link", { name: "Conversations about Jane Smith" }),
      ).toHaveCount(0);

      // The lead loses the card and the page
      const john = await signedIn(browser, LEAD);
      await john.goto(`${APP_URL}/org/acme`);
      await expect(
        john.getByRole("heading", { name: "Acme Inc.", exact: true }),
      ).toBeVisible({ timeout: 15000 });
      await expect(john.getByTestId("led-members")).toHaveCount(0);
      await john.goto(SUBJECT_PAGE);
      await expect(john.getByText("Page not found")).toBeVisible();
      await john.context().close();
    } finally {
      // Back on, so the other conversation tests and retries see the default
      await setConversations(page, true);
    }

    await page.goto(`${APP_URL}/org/acme/admin/members`);
    await expect(
      page.getByRole("link", { name: "Conversations about Jane Smith" }),
    ).toBeVisible({ timeout: 15000 });
  });
});

// Sets the org's conversations switch from admin settings, whatever its state
async function setConversations(page: Page, on: boolean): Promise<void> {
  await page.goto(`${APP_URL}/org/acme/admin/settings`);
  const card = page
    .locator('[data-slot="card"]')
    .filter({ hasText: "Auto-join by email domain" });
  const toggle = card.getByRole("switch", { name: "Conversations" });
  await expect(toggle).toBeVisible({ timeout: 15000 });
  if ((await toggle.isChecked()) === on) return;
  const save = card.getByRole("button", { name: "Save Changes" });
  await toggle.click();
  // The server action POSTs to this page; wait for it before reloading
  await Promise.all([
    page.waitForResponse(
      r =>
        r.request().method() === "POST" &&
        r.url().includes("/org/acme/admin/settings"),
    ),
    save.click(),
  ]);
  await expect(save).toBeDisabled({ timeout: 15000 });
  await page.reload();
  if (on) {
    await expect(toggle).toBeChecked();
  } else {
    await expect(toggle).not.toBeChecked();
  }
}
