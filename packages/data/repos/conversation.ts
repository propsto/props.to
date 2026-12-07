import { createLogger } from "@propsto/logger";
import type {
  ConversationKind,
  ConversationStage,
  ConversationStatus,
  FeedbackVisibility,
  OrganizationRole,
} from "@prisma/client";
import { db } from "../db";
import { stageOrder } from "../utils/conversation-stages";
import { handleError } from "../utils/error-handling";
import { handleSuccess } from "../utils/success-handling";

const logger = createLogger("data");

export type ConversationStepInput = {
  stage: ConversationStage;
  ownerId: string;
  sharedNote: string;
  internalNote?: string | null;
  reviewAt?: Date | null;
  currentUntil?: Date | null;
  consequence?: string | null;
  occurredOn?: Date | null;
  expectedChange?: string | null;
  supportOffered?: string | null;
  discussedLive?: boolean | null;
};

export type CreateConversationInput = {
  organizationId: string;
  subjectUserId: string;
  openedById: string;
  kind: ConversationKind;
  valueId?: string | null;
  standard?: string | null;
  firstStep: Omit<ConversationStepInput, "ownerId">;
};

// What the access helper needs to know about a viewer and a subject
export type ConversationViewerContext = {
  orgRole: OrganizationRole | null;
  leadsSubject: boolean;
};

function optionalText(text: string | null | undefined): string | null {
  const trimmed = text?.trim();
  return trimmed ? trimmed : null;
}

function cleanStep(step: ConversationStepInput) {
  const sharedNote = step.sharedNote.trim();
  if (!sharedNote) {
    throw new Error("A shared note is required");
  }
  return {
    stage: step.stage,
    ownerId: step.ownerId,
    sharedNote,
    internalNote: optionalText(step.internalNote),
    reviewAt: step.reviewAt ?? null,
    currentUntil: step.currentUntil ?? null,
    consequence: optionalText(step.consequence),
    occurredOn: step.occurredOn ?? null,
    expectedChange: optionalText(step.expectedChange),
    supportOffered: optionalText(step.supportOffered),
    discussedLive: step.discussedLive ?? null,
  };
}

// Feedback a lead or admin may see as evidence: approved, and shared beyond the
// recipient. Private feedback stays the recipient's record.
const EVIDENCE_VISIBILITIES: FeedbackVisibility[] = ["PUBLIC", "ORGANIZATION"];

const conversationInclude = {
  subject: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  openedBy: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  value: { select: { id: true, name: true } },
  steps: {
    orderBy: { createdAt: "asc" as const },
    include: {
      owner: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
    },
  },
  evidence: {
    // Re-checked on read: feedback can be hidden or re-moderated after it is attached
    where: {
      status: "APPROVED" as const,
      visibility: { in: EVIDENCE_VISIBILITIES },
    },
    orderBy: { createdAt: "desc" as const },
    select: {
      id: true,
      createdAt: true,
      feedbackType: true,
      template: { select: { name: true } },
    },
  },
};

/**
 * The viewer's org role and whether they lead the subject: a lead is a group
 * admin of any group in this organization the subject belongs to.
 */
export async function getConversationViewerContext(
  viewerId: string,
  organizationId: string,
  subjectUserId: string,
) {
  try {
    logger("getConversationViewerContext", {
      viewerId,
      organizationId,
      subjectUserId,
    });

    const [membership, subjectMembership, lead] = await Promise.all([
      db.organizationMember.findUnique({
        where: { userId_organizationId: { userId: viewerId, organizationId } },
        select: { role: true },
      }),
      db.organizationMember.findUnique({
        where: {
          userId_organizationId: { userId: subjectUserId, organizationId },
        },
        select: { id: true },
      }),
      db.groupAdmin.findFirst({
        where: {
          userId: viewerId,
          group: { organizationId, users: { some: { id: subjectUserId } } },
        },
        select: { id: true },
      }),
    ]);

    const context: ConversationViewerContext = {
      orgRole: membership?.role ?? null,
      // Leading only counts while both are members of the organization
      leadsSubject: Boolean(membership && subjectMembership && lead),
    };
    return handleSuccess(context);
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Open a conversation about an org member with its first step. Snapshots the
 * subject's level name, and refuses a value from another organization.
 */
export async function createConversation(input: CreateConversationInput) {
  try {
    logger("createConversation", {
      organizationId: input.organizationId,
      subjectUserId: input.subjectUserId,
    });

    const firstStep = cleanStep({
      ...input.firstStep,
      ownerId: input.openedById,
    });

    const conversation = await db.$transaction(async tx => {
      const subject = await tx.organizationMember.findUnique({
        where: {
          userId_organizationId: {
            userId: input.subjectUserId,
            organizationId: input.organizationId,
          },
        },
        select: { level: { select: { name: true } } },
      });
      if (!subject) {
        throw new Error("Member not found");
      }

      if (input.valueId) {
        const value = await tx.orgValue.findFirst({
          where: {
            id: input.valueId,
            organizationId: input.organizationId,
            archivedAt: null,
          },
          select: { id: true },
        });
        if (!value) {
          throw new Error("Value not found");
        }
      }

      return tx.conversation.create({
        data: {
          organizationId: input.organizationId,
          subjectUserId: input.subjectUserId,
          openedById: input.openedById,
          kind: input.kind,
          valueId: input.valueId ?? null,
          standard: optionalText(input.standard),
          levelNameSnapshot: subject.level?.name ?? null,
          steps: { create: firstStep },
        },
        include: conversationInclude,
      });
    });

    return handleSuccess(conversation);
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Add a step to an open conversation. Stages never go backwards.
 */
export async function addConversationStep(
  conversationId: string,
  organizationId: string,
  input: ConversationStepInput,
) {
  try {
    logger("addConversationStep", { conversationId, organizationId });

    const step = cleanStep(input);

    const created = await db.$transaction(async tx => {
      // Lock the conversation so concurrent steps and resolves apply in turn
      const locked = await tx.$queryRaw<{ status: ConversationStatus }[]>`
        SELECT status FROM "Conversation"
        WHERE id = ${conversationId} AND "organizationId" = ${organizationId}
        FOR UPDATE`;
      if (locked.length === 0) {
        throw new Error("Conversation not found");
      }
      if (locked[0].status !== "OPEN") {
        throw new Error("This conversation is no longer open");
      }

      // Compare with the highest stage among current steps, not the latest
      // timestamp, which can tie or invert under concurrent writes. A step
      // whose currentUntil has passed no longer counts.
      const reached = await tx.conversationStep.findMany({
        where: {
          conversationId,
          OR: [{ currentUntil: null }, { currentUntil: { gt: new Date() } }],
        },
        distinct: ["stage"],
        select: { stage: true },
      });
      const highest = Math.max(-1, ...reached.map(r => stageOrder(r.stage)));
      if (stageOrder(step.stage) < highest) {
        throw new Error("A step cannot go back to an earlier stage");
      }

      return tx.conversationStep.create({
        data: { ...step, conversationId },
      });
    });

    return handleSuccess(created);
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Mark an open conversation RESOLVED or CLOSED.
 */
export async function resolveConversation(
  conversationId: string,
  organizationId: string,
  status: Exclude<ConversationStatus, "OPEN"> = "RESOLVED",
) {
  try {
    logger("resolveConversation", { conversationId, organizationId, status });

    const result = await db.conversation.updateMany({
      where: { id: conversationId, organizationId, status: "OPEN" },
      data: { status, resolvedAt: new Date() },
    });
    if (result.count === 0) {
      throw new Error("Conversation not found or already resolved");
    }

    return handleSuccess({ id: conversationId, status });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Attach a feedback row the subject received in this organization as evidence.
 * Only approved feedback shared beyond the recipient qualifies. Feedback already
 * attached to another conversation is refused; re-attaching to the same one is
 * a no-op.
 */
export async function attachFeedbackToConversation(
  conversationId: string,
  organizationId: string,
  feedbackId: bigint,
) {
  try {
    logger("attachFeedbackToConversation", {
      conversationId,
      organizationId,
      feedbackId: feedbackId.toString(),
    });

    const conversation = await db.conversation.findFirst({
      where: { id: conversationId, organizationId },
      select: { subjectUserId: true },
    });
    if (!conversation) {
      throw new Error("Conversation not found");
    }

    const result = await db.feedback.updateMany({
      where: {
        id: feedbackId,
        organizationId,
        userId: conversation.subjectUserId,
        status: "APPROVED",
        visibility: { in: EVIDENCE_VISIBILITIES },
        OR: [{ conversationId: null }, { conversationId }],
      },
      data: { conversationId },
    });
    if (result.count === 0) {
      const attachedElsewhere = await db.feedback.findFirst({
        where: {
          id: feedbackId,
          organizationId,
          userId: conversation.subjectUserId,
          conversationId: { not: null },
          NOT: { conversationId },
        },
        select: { id: true },
      });
      throw new Error(
        attachedElsewhere
          ? "This feedback is already evidence in another conversation"
          : "Feedback not found",
      );
    }

    return handleSuccess({ attached: true });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Get one conversation with its steps and evidence. Unredacted: callers must
 * pass it through the app's conversation access helper before showing it.
 */
export async function getConversation(
  conversationId: string,
  organizationId: string,
) {
  try {
    logger("getConversation", { conversationId, organizationId });

    const conversation = await db.conversation.findFirst({
      where: { id: conversationId, organizationId },
      include: conversationInclude,
    });

    return handleSuccess(conversation);
  } catch (e) {
    return handleError(e);
  }
}

/**
 * List the conversations about a member, newest first. Unredacted, like
 * getConversation.
 */
export async function getConversationsForSubject(
  organizationId: string,
  subjectUserId: string,
) {
  try {
    logger("getConversationsForSubject", { organizationId, subjectUserId });

    const conversations = await db.conversation.findMany({
      where: { organizationId, subjectUserId },
      orderBy: { createdAt: "desc" },
      include: conversationInclude,
    });

    return handleSuccess(conversations);
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Whether a user is the subject of at least one conversation in an
 * organization (drives the subject's "Conversations" nav entry).
 */
export async function hasConversationsAsSubject(
  organizationId: string,
  subjectUserId: string,
) {
  try {
    logger("hasConversationsAsSubject", { organizationId, subjectUserId });

    const found = await db.conversation.findFirst({
      where: { organizationId, subjectUserId },
      select: { id: true },
    });

    return handleSuccess(Boolean(found));
  } catch (e) {
    return handleError(e);
  }
}

/**
 * One member of an organization by the user's personal slug, for the
 * /org/<org>/people/<slug> pages. Null when they are not a member.
 */
export async function getOrgMemberBySlug(
  organizationId: string,
  userSlug: string,
) {
  try {
    logger("getOrgMemberBySlug", { organizationId, userSlug });

    const member = await db.organizationMember.findFirst({
      where: {
        organizationId,
        user: { slug: { slug: userSlug.toLowerCase(), scope: "GLOBAL" } },
      },
      select: {
        role: true,
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    return handleSuccess(member);
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Members the viewer leads in an organization: everyone in a group of that
 * organization the viewer administers, except the viewer.
 */
export async function getLedMembers(organizationId: string, viewerId: string) {
  try {
    logger("getLedMembers", { organizationId, viewerId });

    const members = await db.organizationMember.findMany({
      where: {
        organizationId,
        userId: { not: viewerId },
        user: {
          groups: {
            some: { organizationId, admins: { some: { userId: viewerId } } },
          },
        },
      },
      select: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            slug: { select: { slug: true } },
            organizationSlugs: {
              where: { scopedToOrgId: organizationId },
              select: { slug: true },
              take: 1,
            },
          },
        },
      },
      orderBy: { joinedAt: "asc" },
    });

    return handleSuccess(members.map(m => m.user));
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Feedback about the subject that may still be attached as evidence: approved,
 * shared beyond the recipient, received in this organization, not attached yet.
 */
export async function getAttachableFeedback(
  organizationId: string,
  subjectUserId: string,
) {
  try {
    logger("getAttachableFeedback", { organizationId, subjectUserId });

    const feedback = await db.feedback.findMany({
      where: {
        organizationId,
        userId: subjectUserId,
        status: "APPROVED",
        visibility: { in: EVIDENCE_VISIBILITIES },
        conversationId: null,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        createdAt: true,
        feedbackType: true,
        template: { select: { name: true } },
      },
    });

    return handleSuccess(feedback);
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Owners and admins of an organization: the people the escalation path keeps
 * in the loop from the second step on.
 */
export async function getOrganizationAdmins(organizationId: string) {
  try {
    logger("getOrganizationAdmins", { organizationId });

    const admins = await db.organizationMember.findMany({
      where: { organizationId, role: { in: ["OWNER", "ADMIN"] } },
      select: {
        user: { select: { id: true, email: true, firstName: true } },
      },
    });

    return handleSuccess(admins.map(a => a.user));
  } catch (e) {
    return handleError(e);
  }
}

// Only while the subject is still a member: a removed member keeps no access
// to conversations about them, matching the viewer context rule.
function subjectStillMember(userId: string) {
  return {
    subjectUserId: userId,
    organization: {
      members: { some: { userId } },
      // Orgs that turned conversations off drop out of the member's view; no
      // settings row means the default, which is on
      OR: [
        { organizationSettings: { is: null } },
        { organizationSettings: { is: { enableConversations: true } } },
      ],
    },
  };
}

export const MEMBER_REPLY_MAX_LENGTH = 5000;

/**
 * The subject marks a step as read. Read does not mean agreed. The first date
 * is kept; marking again changes nothing. Works whatever the conversation
 * status.
 */
export async function acknowledgeConversationStep(
  stepId: string,
  userId: string,
) {
  try {
    logger("acknowledgeConversationStep", { stepId, userId });

    const where = { id: stepId, conversation: subjectStillMember(userId) };
    const result = await db.conversationStep.updateMany({
      where: { ...where, memberReadAt: null },
      data: { memberReadAt: new Date() },
    });
    if (result.count === 0) {
      // Already marked as read is fine; a step the user may not touch is not
      const alreadyRead = await db.conversationStep.findFirst({
        where: { ...where, memberReadAt: { not: null } },
        select: { id: true },
      });
      if (!alreadyRead) {
        throw new Error("Step not found");
      }
    }

    return handleSuccess({ acknowledged: true });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * The subject's one reply to a step, kept with it permanently: never edited,
 * never deleted. Works whatever the conversation status.
 */
export async function replyToConversationStep(
  stepId: string,
  userId: string,
  reply: string,
) {
  try {
    logger("replyToConversationStep", { stepId, userId });

    const text = reply.trim();
    if (!text) {
      throw new Error("A reply cannot be empty");
    }
    if (text.length > MEMBER_REPLY_MAX_LENGTH) {
      throw new Error(
        `A reply can be at most ${MEMBER_REPLY_MAX_LENGTH} characters`,
      );
    }

    const where = { id: stepId, conversation: subjectStillMember(userId) };
    const result = await db.conversationStep.updateMany({
      where: { ...where, memberReply: null },
      data: { memberReply: text, memberRepliedAt: new Date() },
    });
    if (result.count === 0) {
      const replied = await db.conversationStep.findFirst({
        where: { ...where, memberReply: { not: null } },
        select: { id: true },
      });
      throw new Error(
        replied ? "You already replied to this step" : "Step not found",
      );
    }

    return handleSuccess({ replied: true });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Every conversation a user is the subject of, across the organizations they
 * are still a member of, newest first. Unredacted, like getConversation.
 */
export async function getConversationsForUser(userId: string) {
  try {
    logger("getConversationsForUser", { userId });

    const conversations = await db.conversation.findMany({
      where: subjectStillMember(userId),
      orderBy: { createdAt: "desc" },
      include: {
        ...conversationInclude,
        organization: {
          select: { id: true, name: true, slug: { select: { slug: true } } },
        },
      },
    });

    return handleSuccess(conversations);
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Whether a user is the subject of any conversation in an organization they
 * are still a member of (drives the "Conversations" nav entry).
 */
export async function userIsConversationSubject(userId: string) {
  try {
    logger("userIsConversationSubject", { userId });

    const found = await db.conversation.findFirst({
      where: subjectStillMember(userId),
      select: { id: true },
    });

    return handleSuccess(Boolean(found));
  } catch (e) {
    return handleError(e);
  }
}

export type ConversationWithDetails = NonNullable<
  Awaited<ReturnType<typeof getConversation>>["data"]
>;
