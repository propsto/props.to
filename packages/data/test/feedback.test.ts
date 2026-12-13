import { describe, expect, it } from "vitest";
import { db, Prisma } from "../db";
import {
  createFeedback,
  getFeedbackExportForUser,
  getGiverCounts,
  setRecipientResponse,
} from "../repos/feedback";
import {
  addMember,
  createGroupRow,
  createOrganization,
  createTemplate,
  createUser,
} from "./fixtures";

describe("Feedback_one_recipient check constraint", () => {
  it("refuses a row with no recipient at all", async () => {
    const template = await createTemplate();
    await expect(
      db.feedback.create({ data: { templateId: template.id } }),
    ).rejects.toThrow();
    expect(await db.feedback.count()).toBe(0);
  });

  it("accepts a group as the recipient when there is no person or entity", async () => {
    const org = await createOrganization();
    const group = await createGroupRow(org.id);
    const template = await createTemplate();
    const row = await db.feedback.create({
      data: { templateId: template.id, groupId: group.id },
    });
    expect(row.groupId).toBe(group.id);
  });

  it("createFeedback refuses a submission without a recipient", async () => {
    const template = await createTemplate();
    const result = await createFeedback({ templateId: template.id });
    expect(result.success).toBe(false);
    expect(await db.feedback.count()).toBe(0);
  });
});

describe("createFeedback maxResponses", () => {
  it("stops at the cap and rolls back the counter of the refused submission", async () => {
    const recipient = await createUser("recipient");
    const template = await createTemplate();
    const link = await db.feedbackLink.create({
      data: {
        slug: "capped",
        name: "Capped",
        userId: recipient.id,
        templateId: template.id,
        maxResponses: 1,
      },
    });

    const first = await createFeedback({
      userId: recipient.id,
      templateId: template.id,
      linkId: link.id,
    });
    expect(first.success).toBe(true);

    const second = await createFeedback({
      userId: recipient.id,
      templateId: template.id,
      linkId: link.id,
    });
    expect(second).toMatchObject({
      success: false,
      error: "This feedback link has reached its maximum responses",
    });

    expect(await db.feedback.count({ where: { linkId: link.id } })).toBe(1);
    const after = await db.feedbackLink.findUniqueOrThrow({
      where: { id: link.id },
    });
    expect(after.responseCount).toBe(1);
  });
});

describe("setRecipientResponse", () => {
  it("lets only the recipient answer, keeps the first time and can change the answer", async () => {
    const recipient = await createUser("recipient");
    const giver = await createUser("giver");
    const template = await createTemplate();
    const feedback = await db.feedback.create({
      data: {
        userId: recipient.id,
        submitterId: giver.id,
        templateId: template.id,
      },
    });

    // The giver or a stranger changes nothing
    const bySender = await setRecipientResponse(
      feedback.id,
      giver.id,
      "THANKS",
    );
    expect(bySender.success).toBe(false);

    const first = await setRecipientResponse(
      feedback.id,
      recipient.id,
      "THANKS",
    );
    expect(first.success && first.data.first).toBe(true);
    const afterFirst = await db.feedback.findUniqueOrThrow({
      where: { id: feedback.id },
    });
    expect(afterFirst.recipientResponse).toBe("THANKS");
    expect(afterFirst.recipientRespondedAt).not.toBeNull();

    const changed = await setRecipientResponse(
      feedback.id,
      recipient.id,
      "ACTING_ON_IT",
    );
    expect(changed.success && changed.data.first).toBe(false);
    const afterChange = await db.feedback.findUniqueOrThrow({
      where: { id: feedback.id },
    });
    expect(afterChange.recipientResponse).toBe("ACTING_ON_IT");
    expect(afterChange.recipientRespondedAt).toEqual(
      afterFirst.recipientRespondedAt,
    );
  });

  it("refuses feedback that is not approved", async () => {
    const recipient = await createUser("recipient");
    const template = await createTemplate();
    const feedback = await db.feedback.create({
      data: {
        userId: recipient.id,
        templateId: template.id,
        status: "PENDING_MODERATION",
      },
    });
    const result = await setRecipientResponse(
      feedback.id,
      recipient.id,
      "TELL_ME_MORE",
    );
    expect(result.success).toBe(false);
    const row = await db.feedback.findUniqueOrThrow({
      where: { id: feedback.id },
    });
    expect(row.recipientResponse).toBeNull();
  });
});

describe("getFeedbackExportForUser", () => {
  it("returns only the user's own approved props, newest first, with template fields", async () => {
    const recipient = await createUser("recipient");
    const other = await createUser("other");
    const template = await createTemplate();
    const daysAgo = (days: number) =>
      new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const create = (data: Partial<Prisma.FeedbackUncheckedCreateInput>) =>
      db.feedback.create({
        data: { templateId: template.id, userId: recipient.id, ...data },
      });

    const older = await create({ createdAt: daysAgo(10) });
    const newer = await create({ createdAt: daysAgo(1) });
    await create({ status: "PENDING_MODERATION" });
    await create({ status: "REJECTED" });
    await create({ userId: other.id });

    const result = await getFeedbackExportForUser(recipient.id);
    expect(result.success).toBe(true);
    expect(result.data?.map(f => f.id)).toEqual([newer.id, older.id]);
    expect(Array.isArray(result.data?.[0].template.fields)).toBe(true);
  });
});

describe("getGiverCounts", () => {
  it("counts approved, named, non-advice props from the last 365 days, largest first", async () => {
    const recipient = await createUser("recipient");
    const other = await createUser("other");
    const frequent = await createUser("frequent");
    const occasional = await createUser("occasional");
    const template = await createTemplate();
    const daysAgo = (days: number) =>
      new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const prop = (
      data: Partial<Prisma.FeedbackUncheckedCreateInput> = {},
    ): Prisma.FeedbackUncheckedCreateInput => ({
      templateId: template.id,
      userId: recipient.id,
      ...data,
    });

    await db.feedback.createMany({
      data: [
        // Counted: three from the frequent giver, two from the occasional one
        prop({ submitterId: frequent.id }),
        prop({ submitterId: frequent.id }),
        prop({ submitterId: frequent.id, createdAt: daysAgo(30) }),
        prop({ submitterId: occasional.id }),
        prop({ submitterId: occasional.id, createdAt: daysAgo(364) }),
        // Not counted
        prop({ submitterId: occasional.id, createdAt: daysAgo(366) }),
        prop({ submitterId: frequent.id, status: "PENDING_MODERATION" }),
        prop({ submitterId: frequent.id, feedbackType: "ADVICE" }),
        prop({ submitterId: null, submitterEmail: "anon@example.com" }),
        prop({ submitterId: frequent.id, userId: other.id }),
      ],
    });

    const result = await getGiverCounts(recipient.id);
    expect(result).toMatchObject({ success: true, data: [3, 2] });
  });
});

describe("createFeedback review declaration snapshot", () => {
  it("keeps the declaration in force when the prop was written", async () => {
    const org = await createOrganization();
    const recipient = await createUser("recipient");
    const template = await createTemplate();

    const undeclared = await createFeedback({
      userId: recipient.id,
      organizationId: org.id,
      templateId: template.id,
    });
    expect(undeclared.success && undeclared.data.informsReviewsSnapshot).toBe(
      null,
    );

    await db.organizationFeedbackSettings.create({
      data: { organizationId: org.id, propsInformReviews: true },
    });
    const declared = await createFeedback({
      userId: recipient.id,
      organizationId: org.id,
      templateId: template.id,
    });
    expect(declared.success && declared.data.informsReviewsSnapshot).toBe(true);

    await db.organizationFeedbackSettings.update({
      where: { organizationId: org.id },
      data: { propsInformReviews: false },
    });
    const kept = await db.feedback.findUniqueOrThrow({
      where: { id: declared.success ? declared.data.id : 0n },
    });
    expect(kept.informsReviewsSnapshot).toBe(true);
  });

  it("refuses a prop whose giver was not shown a Yes now in force", async () => {
    const org = await createOrganization();
    const recipient = await createUser("recipient");
    const template = await createTemplate();
    await db.organizationFeedbackSettings.create({
      data: { organizationId: org.id, propsInformReviews: true },
    });
    const prop = {
      userId: recipient.id,
      organizationId: org.id,
      templateId: template.id,
    };

    const unseen = await createFeedback({
      ...prop,
      informsReviewsShown: false,
    });
    expect(unseen.success).toBe(false);
    expect(unseen.error).toContain("review declaration changed");
    expect(await db.feedback.count({ where: { organizationId: org.id } })).toBe(
      0,
    );

    const seen = await createFeedback({ ...prop, informsReviewsShown: true });
    expect(seen.success && seen.data.informsReviewsSnapshot).toBe(true);
    // Listed for admins only when the form also said they can read it
    expect(seen.success && seen.data.adminReadShownSnapshot).toBe(false);

    const untold = await createFeedback({
      ...prop,
      informsReviewsShown: true,
      adminReadShown: false,
    });
    expect(untold.success).toBe(false);
    expect(untold.error).toContain("admin-read notice changed");

    const told = await createFeedback({
      ...prop,
      informsReviewsShown: true,
      adminReadShown: true,
    });
    expect(told.success && told.data.adminReadShownSnapshot).toBe(true);
    // An advice request is never listed, so there is nothing to have been told
    const advice = await createFeedback({
      ...prop,
      feedbackType: "ADVICE",
      informsReviewsShown: true,
      adminReadShown: false,
    });
    expect(advice.success && advice.data.adminReadShownSnapshot).toBe(false);
  });
});

describe("createFeedback provenance snapshots", () => {
  it("freezes the org, group, role and signed-in giver at the moment of giving", async () => {
    const org = await createOrganization();
    const group = await createGroupRow(org.id);
    const recipient = await createUser("recipient");
    await addMember(recipient.id, org.id, "ADMIN");
    const giver = await createUser("giver");
    await db.user.update({
      where: { id: giver.id },
      data: {
        lastName: "Smith",
        email: `${giver.id}@Acme.COM`,
        emailVerified: new Date(),
      },
    });
    const template = await createTemplate();

    const result = await createFeedback({
      userId: recipient.id,
      organizationId: org.id,
      groupId: group.id,
      submitterId: giver.id,
      templateId: template.id,
    });
    expect(result.success).toBe(true);
    const id = result.success ? result.data.id : 0n;

    await db.organization.update({
      where: { id: org.id },
      data: { name: "Renamed" },
    });
    const row = await db.feedback.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({
      organizationNameSnapshot: org.name,
      groupNameSnapshot: group.name,
      userOrgRoleSnapshot: "ADMIN",
      submitterNameSnapshot: "giver Smith",
      submitterDomainSnapshot: "acme.com",
      submitterVerified: true,
    });
  });

  it("prefers the hosted domain and leaves giver columns empty without a submitter", async () => {
    const org = await createOrganization();
    const recipient = await createUser("recipient");
    const giver = await createUser("giver");
    await db.user.update({
      where: { id: giver.id },
      data: { hostedDomain: "Workspace.io" },
    });
    const template = await createTemplate();

    const named = await createFeedback({
      userId: recipient.id,
      organizationId: org.id,
      submitterId: giver.id,
      templateId: template.id,
    });
    expect(named.success && named.data).toMatchObject({
      submitterDomainSnapshot: "workspace.io",
      submitterVerified: false,
    });

    const anonymous = await createFeedback({
      userId: recipient.id,
      organizationId: org.id,
      templateId: template.id,
      submitterName: "Typed name",
    });
    expect(anonymous.success && anonymous.data).toMatchObject({
      organizationNameSnapshot: org.name,
      submitterNameSnapshot: null,
      submitterDomainSnapshot: null,
      submitterVerified: false,
    });
  });
});
