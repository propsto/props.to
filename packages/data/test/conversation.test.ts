import { describe, expect, it } from "vitest";
import { db } from "../db";
import {
  acknowledgeConversationStep,
  addConversationStep,
  createConversation,
  replyToConversationStep,
  resolveConversation,
} from "../repos/conversation";
import {
  CONVERSATION_VIEW_WINDOW_MS,
  logConversationView,
} from "../repos/audit-log";
import { addMember, createOrganization, createUser } from "./fixtures";

async function openConversation(stage: "DIRECT" | "REPEATED" | "FINAL") {
  const org = await createOrganization();
  const lead = await createUser("lead");
  const subject = await createUser("subject");
  await addMember(lead.id, org.id, "ADMIN");
  await addMember(subject.id, org.id);
  const result = await createConversation({
    organizationId: org.id,
    subjectUserId: subject.id,
    openedById: lead.id,
    kind: "PERFORMANCE",
    firstStep: { stage, sharedNote: "First talk" },
  });
  if (!result.success) throw new Error(result.error);
  return { org, lead, conversation: result.data };
}

describe("createConversation", () => {
  it("stores the kind picked at triage", async () => {
    const { conversation } = await openConversation("DIRECT");
    expect(conversation.kind).toBe("PERFORMANCE");

    const org = await createOrganization();
    const lead = await createUser("lead");
    const subject = await createUser("subject");
    await addMember(lead.id, org.id, "ADMIN");
    await addMember(subject.id, org.id);
    const conduct = await createConversation({
      organizationId: org.id,
      subjectUserId: subject.id,
      openedById: lead.id,
      kind: "CONDUCT",
      standard: "Code of conduct",
      firstStep: { stage: "DIRECT", sharedNote: "Raised your voice" },
    });
    if (!conduct.success) throw new Error(conduct.error);
    const stored = await db.conversation.findUnique({
      where: { id: conduct.data.id },
      select: { kind: true },
    });
    expect(stored?.kind).toBe("CONDUCT");
  });
});

describe("addConversationStep", () => {
  it("refuses a step at an earlier stage than one already reached", async () => {
    const { org, lead, conversation } = await openConversation("REPEATED");

    const back = await addConversationStep(conversation.id, org.id, {
      stage: "DIRECT",
      ownerId: lead.id,
      sharedNote: "Going back",
    });
    expect(back).toMatchObject({
      success: false,
      error: "A step cannot go back to an earlier stage",
    });

    const same = await addConversationStep(conversation.id, org.id, {
      stage: "REPEATED",
      ownerId: lead.id,
      sharedNote: "Again",
    });
    expect(same.success).toBe(true);

    const forward = await addConversationStep(conversation.id, org.id, {
      stage: "FINAL",
      ownerId: lead.id,
      sharedNote: "Last one",
    });
    expect(forward.success).toBe(true);

    expect(
      await db.conversationStep.count({
        where: { conversationId: conversation.id },
      }),
    ).toBe(3);
  });

  it("accepts a DIRECT step after the only REPEATED step expired", async () => {
    const org = await createOrganization();
    const lead = await createUser("lead");
    const subject = await createUser("subject");
    await addMember(lead.id, org.id, "ADMIN");
    await addMember(subject.id, org.id);
    const opened = await createConversation({
      organizationId: org.id,
      subjectUserId: subject.id,
      openedById: lead.id,
      kind: "PERFORMANCE",
      firstStep: {
        stage: "REPEATED",
        sharedNote: "Repeated a while ago",
        currentUntil: new Date("2026-01-01T00:00:00Z"),
      },
    });
    if (!opened.success) throw new Error(opened.error);
    expect(opened.data.steps[0].currentUntil).toEqual(
      new Date("2026-01-01T00:00:00Z"),
    );

    const direct = await addConversationStep(opened.data.id, org.id, {
      stage: "DIRECT",
      ownerId: lead.id,
      sharedNote: "A new issue starts at the first stage",
      currentUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    });
    expect(direct.success).toBe(true);
  });

  it("keeps the structured step fields and trims their text", async () => {
    const { org, lead, conversation } = await openConversation("DIRECT");
    const occurredOn = new Date("2026-11-30T00:00:00Z");

    const result = await addConversationStep(conversation.id, org.id, {
      stage: "REPEATED",
      ownerId: lead.id,
      sharedNote: "The release notes were late again",
      occurredOn,
      expectedChange: "  Send the notes the day before the release  ",
      supportOffered: "   ",
      discussedLive: true,
    });
    if (!result.success) throw new Error(result.error);

    const stored = await db.conversationStep.findUniqueOrThrow({
      where: { id: result.data.id },
    });
    expect(stored).toMatchObject({
      occurredOn,
      expectedChange: "Send the notes the day before the release",
      supportOffered: null,
      discussedLive: true,
    });
    // Steps recorded without them keep null
    expect(conversation.steps[0]).toMatchObject({
      occurredOn: null,
      expectedChange: null,
      supportOffered: null,
      discussedLive: null,
    });
  });

  it("refuses a step on a resolved conversation or from another org", async () => {
    const { org, lead, conversation } = await openConversation("DIRECT");
    const other = await createOrganization("other");
    const step = {
      stage: "DIRECT" as const,
      ownerId: lead.id,
      sharedNote: "x",
    };

    expect(
      (await addConversationStep(conversation.id, other.id, step)).success,
    ).toBe(false);
    expect((await resolveConversation(conversation.id, org.id)).success).toBe(
      true,
    );
    expect(
      (await addConversationStep(conversation.id, org.id, step)).success,
    ).toBe(false);
  });
});

describe("member reply and acknowledgement", () => {
  it("keeps one reply per step and refuses a second", async () => {
    const { conversation } = await openConversation("DIRECT");
    const step = conversation.steps[0];
    const subjectId = conversation.subjectUserId;

    expect(
      (await replyToConversationStep(step.id, subjectId, "   ")).success,
    ).toBe(false);
    const first = await replyToConversationStep(
      step.id,
      subjectId,
      "  I was covering the on-call  ",
    );
    expect(first.success).toBe(true);
    const second = await replyToConversationStep(
      step.id,
      subjectId,
      "Changed my mind",
    );
    expect(second).toMatchObject({
      success: false,
      error: "You already replied to this step",
    });

    const stored = await db.conversationStep.findUniqueOrThrow({
      where: { id: step.id },
    });
    expect(stored.memberReply).toBe("I was covering the on-call");
    expect(stored.memberRepliedAt).toBeInstanceOf(Date);
  });

  it("refuses a reply or acknowledgement from anyone but the subject", async () => {
    const { org, lead, conversation } = await openConversation("DIRECT");
    const step = conversation.steps[0];
    const colleague = await createUser("colleague");
    await addMember(colleague.id, org.id);

    for (const userId of [lead.id, colleague.id]) {
      expect(
        await replyToConversationStep(step.id, userId, "Not mine to say"),
      ).toMatchObject({ success: false, error: "Step not found" });
      expect(await acknowledgeConversationStep(step.id, userId)).toMatchObject({
        success: false,
        error: "Step not found",
      });
    }

    const untouched = await db.conversationStep.findUniqueOrThrow({
      where: { id: step.id },
    });
    expect(untouched.memberReply).toBeNull();
    expect(untouched.memberReadAt).toBeNull();
  });

  it("keeps the first read date, also on a resolved conversation", async () => {
    const { org, conversation } = await openConversation("DIRECT");
    const step = conversation.steps[0];
    const subjectId = conversation.subjectUserId;
    await resolveConversation(conversation.id, org.id);

    expect(
      (await acknowledgeConversationStep(step.id, subjectId)).success,
    ).toBe(true);
    const first = await db.conversationStep.findUniqueOrThrow({
      where: { id: step.id },
    });
    expect(first.memberReadAt).toBeInstanceOf(Date);

    expect(
      (await acknowledgeConversationStep(step.id, subjectId)).success,
    ).toBe(true);
    const again = await db.conversationStep.findUniqueOrThrow({
      where: { id: step.id },
    });
    expect(again.memberReadAt).toEqual(first.memberReadAt);
  });
});

describe("logConversationView", () => {
  it("records one view per actor and member inside the window", async () => {
    const { org, lead, conversation } = await openConversation("DIRECT");
    const subjectUserId = conversation.subjectUserId;
    const other = await createUser("other-lead");
    await addMember(other.id, org.id, "ADMIN");
    const start = new Date();
    const view = (actorId: string, at: Date) =>
      logConversationView({
        organizationId: org.id,
        actorId,
        subjectUserId,
        now: at,
      });

    expect((await view(lead.id, start)).data).toEqual({ recorded: true });
    // A refresh a minute later is the same read
    expect(
      (await view(lead.id, new Date(start.getTime() + 60_000))).data,
    ).toEqual({ recorded: false });
    // Another actor is a separate read
    expect((await view(other.id, start)).data).toEqual({ recorded: true });
    // Past the window it counts again
    expect(
      (
        await view(
          lead.id,
          new Date(start.getTime() + CONVERSATION_VIEW_WINDOW_MS + 1),
        )
      ).data,
    ).toEqual({ recorded: true });

    const logs = await db.auditLog.findMany({
      where: { organizationId: org.id, action: "CONVERSATION_VIEWED" },
    });
    expect(logs).toHaveLength(3);
    expect(logs.every(l => l.resourceId === subjectUserId)).toBe(true);
  });
});
