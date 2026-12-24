import { describe, expect, it } from "vitest";
import { db } from "../db";
import { BOOTSTRAP_IDS, bootstrapTemplates } from "../bootstrap";
import {
  adoptManagedLink,
  createAdviceLink,
  createFeedbackLink,
  createGroupFeedbackLink,
  createManagedFeedbackLink,
  deleteManagedFeedbackLink,
  ensureClientLink,
} from "../repos/feedback-link";
import {
  addMember,
  createGroupRow,
  createOrganization,
  createTemplate,
  createUser,
} from "./fixtures";

async function managedLink() {
  const org = await createOrganization();
  const admin = await createUser("admin");
  await addMember(admin.id, org.id, "ADMIN");
  const template = await createTemplate(org.id);
  const result = await createManagedFeedbackLink({
    organizationId: org.id,
    managedByUserId: admin.id,
    templateId: template.id,
    name: "Quarterly",
  });
  if (!result.success) throw new Error(result.error);
  return { org, admin, link: result.data };
}

describe("adoptManagedLink", () => {
  it("gives a member one personal, unmanaged copy", async () => {
    const { org, link } = await managedLink();
    const member = await createUser("member");
    await addMember(member.id, org.id);

    const adopted = await adoptManagedLink({
      sourceManagedId: link.id,
      userId: member.id,
    });
    expect(adopted.success).toBe(true);
    expect(adopted.data).toMatchObject({
      userId: member.id,
      organizationId: org.id,
      isManaged: false,
      sourceManagedId: link.id,
    });

    const again = await adoptManagedLink({
      sourceManagedId: link.id,
      userId: member.id,
    });
    expect(again).toMatchObject({
      success: false,
      error: "You have already adopted this link",
    });
    expect(
      await db.feedbackLink.count({ where: { sourceManagedId: link.id } }),
    ).toBe(1);
  });

  it("refuses a user outside the organization", async () => {
    const { link } = await managedLink();
    const outsider = await createUser("outsider");
    const result = await adoptManagedLink({
      sourceManagedId: link.id,
      userId: outsider.id,
    });
    expect(result).toMatchObject({
      success: false,
      error: "User is not a member of this organization",
    });
  });

  it("refuses a paused managed link and a link that is not managed", async () => {
    const { org, link } = await managedLink();
    const member = await createUser("member");
    await addMember(member.id, org.id);

    await db.feedbackLink.update({
      where: { id: link.id },
      data: { isActive: false },
    });
    expect(
      await adoptManagedLink({ sourceManagedId: link.id, userId: member.id }),
    ).toMatchObject({ success: false, error: "This managed link is paused" });

    const personal = await db.feedbackLink.create({
      data: {
        slug: "personal",
        name: "Personal",
        userId: member.id,
        organizationId: org.id,
        templateId: link.templateId,
      },
    });
    expect(
      await adoptManagedLink({
        sourceManagedId: personal.id,
        userId: member.id,
      }),
    ).toMatchObject({ success: false, error: "This is not a managed link" });
  });
});

describe("createAdviceLink", () => {
  it("creates a hidden, private, personal advice link", async () => {
    await bootstrapTemplates(db);
    const user = await createUser("asker");

    const result = await createAdviceLink(user.id, "the launch");
    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      name: "Advice on the launch",
      userId: user.id,
      organizationId: null,
      templateId: BOOTSTRAP_IDS.adviceTemplate,
      feedbackType: "ADVICE",
      visibility: "PRIVATE",
      isHidden: true,
    });
  });

  it("refuses the advice template or type on any other link shape", async () => {
    await bootstrapTemplates(db);
    const org = await createOrganization();
    const user = await createUser("asker");
    await addMember(user.id, org.id);

    const orgAdvice = await createFeedbackLink({
      userId: user.id,
      organizationId: org.id,
      templateId: BOOTSTRAP_IDS.adviceTemplate,
      name: "Advice in the org",
      feedbackType: "ADVICE",
      visibility: "PRIVATE",
      isHidden: true,
    });
    expect(orgAdvice.success).toBe(false);

    const publicAdvice = await createFeedbackLink({
      userId: user.id,
      templateId: BOOTSTRAP_IDS.adviceTemplate,
      name: "Advice as props",
      feedbackType: "RECOGNITION",
      visibility: "PUBLIC",
    });
    expect(publicAdvice.success).toBe(false);

    const adviceTypeOnProps = await createFeedbackLink({
      userId: user.id,
      templateId: BOOTSTRAP_IDS.propsTemplate,
      name: "Props typed as advice",
      feedbackType: "ADVICE",
      visibility: "PRIVATE",
      isHidden: true,
    });
    expect(adviceTypeOnProps.success).toBe(false);

    const managedAdvice = await createManagedFeedbackLink({
      organizationId: org.id,
      managedByUserId: user.id,
      templateId: BOOTSTRAP_IDS.adviceTemplate,
      name: "Managed advice",
    });
    expect(managedAdvice.success).toBe(false);

    expect(await db.feedbackLink.count()).toBe(0);
  });

  it("keeps the advice template out of the default templates", async () => {
    await bootstrapTemplates(db);
    const advice = await db.feedbackTemplate.findUniqueOrThrow({
      where: { id: BOOTSTRAP_IDS.adviceTemplate },
    });
    expect(advice).toMatchObject({ isDefault: false, isPublic: false });
  });

  it("keeps Quick Props as the team link fallback template", async () => {
    await bootstrapTemplates(db);
    const org = await createOrganization();
    const group = await createGroupRow(org.id);

    const result = await createGroupFeedbackLink({
      groupId: group.id,
      organizationId: org.id,
      name: "Team props",
    });
    expect(result.success).toBe(true);
    expect(result.data?.templateId).toBe(BOOTSTRAP_IDS.propsTemplate);
  });
});

describe("deleteManagedFeedbackLink", () => {
  it("unlinks the adopted copies only when the managed link is deleted", async () => {
    const { org, link } = await managedLink();
    const member = await createUser("member");
    await addMember(member.id, org.id);
    const adopted = await adoptManagedLink({
      sourceManagedId: link.id,
      userId: member.id,
    });
    const source = async () =>
      (await db.feedbackLink.findUnique({ where: { id: adopted.data!.id } }))
        ?.sourceManagedId;

    // What a client could send in place of an id
    const filter = { not: "" } as unknown as string;
    expect((await deleteManagedFeedbackLink(filter, org.id)).success).toBe(
      false,
    );
    expect(await source()).toBe(link.id);

    expect((await deleteManagedFeedbackLink(link.id, org.id)).success).toBe(
      true,
    );
    expect(await source()).toBeNull();
  });
});

describe("ensureClientLink", () => {
  it("creates one personal client link and reuses it", async () => {
    await bootstrapTemplates(db);
    const user = await createUser("freelancer");

    const first = await ensureClientLink(user.id);
    expect(first.success).toBe(true);
    expect(first.data).toMatchObject({
      name: "Client feedback",
      userId: user.id,
      organizationId: null,
      templateId: BOOTSTRAP_IDS.clientTemplate,
      feedbackType: "RECOGNITION",
      visibility: "PRIVATE",
      isHidden: false,
    });

    const again = await ensureClientLink(user.id);
    expect(again.data?.id).toBe(first.data?.id);
    expect(await db.feedbackLink.count({ where: { userId: user.id } })).toBe(1);
  });
  it("replaces a client link that can no longer take responses", async () => {
    await bootstrapTemplates(db);
    const user = await createUser("freelancer");
    const first = await ensureClientLink(user.id);
    await db.feedbackLink.update({
      where: { id: first.data!.id },
      data: { maxResponses: 1, responseCount: 1 },
    });

    const next = await ensureClientLink(user.id);
    expect(next.success).toBe(true);
    expect(next.data?.id).not.toBe(first.data?.id);
  });
});
