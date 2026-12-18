import { createHmac } from "node:crypto";
import { constServer } from "@propsto/constants/server";
import { createLogger } from "@propsto/logger";
import { db, Prisma } from "../db";
import { handleError } from "../utils/error-handling";
import { handleSuccess } from "../utils/success-handling";
import {
  FeedbackSource,
  FeedbackStatus,
  FeedbackType,
  FeedbackVisibility,
  GiverRelationship,
  RecipientResponse,
} from "@prisma/client";

import { openProjectWhere } from "./group";

const logger = createLogger("data");

// Types for feedback data
export type FeedbackWithRelations = Prisma.FeedbackGetPayload<{
  include: {
    user: {
      select: {
        id: true;
        firstName: true;
        lastName: true;
        email: true;
        image: true;
      };
    };
    submitter: {
      select: {
        id: true;
        firstName: true;
        lastName: true;
        email: true;
        image: true;
      };
    };
    template: { select: { id: true; name: true; feedbackType: true } };
    organization: { select: { id: true; name: true } };
    group: { select: { id: true; name: true } };
    entity: { select: { id: true; name: true } };
    link: { select: { id: true; slug: true; name: true } };
    goals: { select: { id: true; title: true } };
    values: { select: { value: { select: { id: true; name: true } } } };
  };
}>;

export type FeedbackStats = {
  received: number;
  sent: number;
  pendingModeration: number;
  averageRating: number | null;
  recentCount: number; // Last 30 days
  activeLinks: number;
};

export type OrgFeedbackStats = FeedbackStats & {
  totalMembers: number;
  membersWithFeedback: number;
  feedbackByType: Record<FeedbackType, number>;
};

const feedbackInclude = Prisma.validator<Prisma.FeedbackInclude>()({
  user: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      image: true,
    },
  },
  submitter: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      image: true,
    },
  },
  template: { select: { id: true, name: true, feedbackType: true } },
  organization: { select: { id: true, name: true } },
  group: { select: { id: true, name: true } },
  entity: { select: { id: true, name: true } },
  link: { select: { id: true, slug: true, name: true } },
  goals: { select: { id: true, title: true } },
  values: {
    select: { value: { select: { id: true, name: true } } },
    orderBy: { value: { order: "asc" } },
  },
});

// Create feedback. With a linkId the link's responseCount is incremented in the
// same transaction and maxResponses is enforced on the locked row, so two
// concurrent submissions cannot both slip under the cap.
export async function createFeedback(data: {
  // Exactly one recipient: a person, an entity, or a group (groupId with
  // neither of the others). Entity and group feedback has no recipient person,
  // so it never reaches a personal record.
  userId?: string;
  entityId?: string;
  context?: string; // Entity: what the visitor was looking at; otherwise the project or engagement
  source?: FeedbackSource; // Entity only: INTERNAL from a member of its org, EXTERNAL otherwise
  relationship?: GiverRelationship;
  templateId: string;
  fieldsData?: Prisma.InputJsonValue;
  organizationId?: string;
  groupId?: string;
  linkId?: string;
  submitterId?: string;
  submitterEmail?: string;
  submitterName?: string;
  visibility?: FeedbackVisibility;
  feedbackType?: FeedbackType;
  status?: FeedbackStatus;
  organizationNameSnapshot?: string;
  groupNameSnapshot?: string;
  userOrgRoleSnapshot?: string;
  valueIds?: string[]; // Org values to tag, already checked against the org
  // What the giver's form said about reviews; when set, a Yes they were not
  // shown refuses the prop instead of making it admin-readable
  informsReviewsShown?: boolean;
  // Whether that form also said the org's admins can read the prop. Only a
  // prop whose giver was told is listed for them; when set to false, a prop
  // that would be listed is refused instead (the link changed under the form)
  adminReadShown?: boolean;
  // The same, for the leads of the recipient's clients and projects
  leadReadShown?: boolean;
}): Promise<HandleEvent<FeedbackWithRelations>> {
  try {
    logger("createFeedback", {
      userId: data.userId,
      entityId: data.entityId,
      templateId: data.templateId,
    });
    // Exactly one recipient: a person, an entity, or (with neither) a group.
    // groupId beside a userId stays context, not a recipient.
    if (data.userId && data.entityId) {
      throw new Error("Feedback needs a recipient or an entity, not both");
    }
    if (!data.userId && !data.entityId && !data.groupId) {
      throw new Error("Feedback needs a recipient: a person, entity, or group");
    }
    const feedback = await db.$transaction(async tx => {
      let linkPrivateSnapshot = false;
      if (data.linkId) {
        const link = await tx.feedbackLink.update({
          where: { id: data.linkId },
          data: { responseCount: { increment: 1 } },
          select: { maxResponses: true, responseCount: true, visibility: true },
        });
        linkPrivateSnapshot = link.visibility === "PRIVATE";
        if (link.maxResponses && link.responseCount > link.maxResponses) {
          throw new Error(
            "This feedback link has reached its maximum responses",
          );
        }
      }
      // Snapshot the recipient's level and role so the record keeps them after reassignment
      const recipientMember =
        data.organizationId && data.userId
          ? await tx.organizationMember.findUnique({
              where: {
                userId_organizationId: {
                  userId: data.userId,
                  organizationId: data.organizationId,
                },
              },
              select: { role: true, level: { select: { name: true } } },
            })
          : null;
      // The recipient's open clients and projects, by name: people move on,
      // the prop keeps where they worked when it was written
      const recipientGroups =
        data.organizationId && data.userId
          ? await tx.group.findMany({
              where: {
                organizationId: data.organizationId,
                users: { some: { id: data.userId } },
                ...openProjectWhere,
              },
              select: {
                id: true,
                name: true,
                parent: { select: { id: true, name: true, isProject: true } },
              },
              orderBy: { name: "asc" },
            })
          : [];
      // A project's people are also its client's people
      const recipientProjectGroups = recipientGroups.flatMap(g =>
        g.parent?.isProject ? [g.parent, g] : [g],
      );
      const recipientProjects = [
        ...new Set(recipientProjectGroups.map(g => g.name)),
      ];
      const recipientProjectIds = [
        ...new Set(recipientProjectGroups.map(g => g.id)),
      ];
      // Freeze provenance from the database, not the caller: names and the
      // giver's account can change later, the prop keeps what was true now
      const organization = data.organizationId
        ? await tx.organization.findUnique({
            where: { id: data.organizationId },
            select: { name: true },
          })
        : null;
      const group = data.groupId
        ? await tx.group.findUnique({
            where: { id: data.groupId },
            select: { name: true },
          })
        : null;
      const submitter = data.submitterId
        ? await tx.user.findUnique({
            where: { id: data.submitterId },
            select: {
              firstName: true,
              lastName: true,
              email: true,
              hostedDomain: true,
              emailVerified: true,
            },
          })
        : null;
      const submitterNameSnapshot = submitter
        ? [submitter.firstName, submitter.lastName]
            .filter(Boolean)
            .join(" ")
            .trim() || null
        : null;
      const submitterDomainSnapshot = submitter
        ? (submitter.hostedDomain ?? submitter.email.split("@")[1] ?? "")
            .toLowerCase()
            .trim() || null
        : null;
      // Keep the org's review declaration in force at writing time; a later
      // change of the setting only applies to props written afterwards
      const reviewDeclaration =
        data.organizationId && !data.entityId
          ? await tx.organizationFeedbackSettings.findUnique({
              where: { organizationId: data.organizationId },
              select: {
                propsInformReviews: true,
                leadsReadProjectFeedback: true,
              },
            })
          : null;
      if (
        data.informsReviewsShown === false &&
        reviewDeclaration?.propsInformReviews === true
      ) {
        throw new Error(
          "The review declaration changed after the form was shown",
        );
      }
      // What the admin Feedback page may list (getOrgReadableFeedback), as
      // things stand now, not as they stood when the form was rendered
      const adminReadable =
        reviewDeclaration?.propsInformReviews === true &&
        Boolean(data.userId) &&
        data.feedbackType !== "ADVICE" &&
        !linkPrivateSnapshot;
      if (data.adminReadShown === false && adminReadable) {
        throw new Error(
          "The admin-read notice changed after the form was shown",
        );
      }
      // The org also lets a client's or project's leads read it
      const leadReadable =
        adminReadable && reviewDeclaration?.leadsReadProjectFeedback === true;
      if (data.leadReadShown === false && leadReadable) {
        throw new Error(
          "The lead-read notice changed after the form was shown",
        );
      }
      return tx.feedback.create({
        data: {
          userId: data.userId,
          entityId: data.entityId,
          context: data.context,
          source: data.entityId ? data.source : undefined,
          relationship: data.relationship,
          templateId: data.templateId,
          fieldsData: data.fieldsData,
          organizationId: data.organizationId,
          groupId: data.groupId,
          linkId: data.linkId,
          submitterId: data.submitterId,
          submitterEmail: data.submitterEmail,
          submitterName: data.submitterName,
          visibility: data.visibility ?? "PRIVATE",
          feedbackType: data.feedbackType ?? "RECOGNITION",
          status: data.status ?? "APPROVED",
          organizationNameSnapshot:
            data.organizationNameSnapshot ?? organization?.name,
          groupNameSnapshot: data.groupNameSnapshot ?? group?.name,
          userOrgRoleSnapshot:
            data.userOrgRoleSnapshot ?? recipientMember?.role,
          recipientLevelName: recipientMember?.level?.name,
          recipientProjects,
          recipientProjectIds,
          linkPrivateSnapshot,
          submitterNameSnapshot,
          submitterDomainSnapshot,
          submitterVerified: Boolean(submitter?.emailVerified),
          informsReviewsSnapshot: reviewDeclaration?.propsInformReviews,
          adminReadShownSnapshot: data.adminReadShown === true && adminReadable,
          leadReadShownSnapshot: data.leadReadShown === true && leadReadable,
          ...(data.valueIds &&
            data.valueIds.length > 0 && {
              values: { create: data.valueIds.map(valueId => ({ valueId })) },
            }),
        },
        include: feedbackInclude,
      });
    });
    return handleSuccess(feedback);
  } catch (e) {
    return handleError(e);
  }
}

// Get single feedback by ID
export async function getFeedback(
  id: bigint,
): Promise<HandleEvent<FeedbackWithRelations | null>> {
  try {
    logger("getFeedback", { id: id.toString() });
    const feedback = await db.feedback.findUnique({
      where: { id },
      include: feedbackInclude,
    });
    return handleSuccess(feedback);
  } catch (e) {
    return handleError(e);
  }
}

// Update feedback. Snapshot columns are written once in createFeedback and never updated.
export async function updateFeedback(
  id: bigint,
  data: {
    fieldsData?: Prisma.InputJsonValue;
    visibility?: FeedbackVisibility;
    status?: FeedbackStatus;
  },
): Promise<HandleEvent<FeedbackWithRelations>> {
  try {
    logger("updateFeedback", { id: id.toString(), data });
    const feedback = await db.feedback.update({
      where: { id },
      data,
      include: feedbackInclude,
    });
    return handleSuccess(feedback);
  } catch (e) {
    return handleError(e);
  }
}

// Delete feedback
export async function deleteFeedback(
  id: bigint,
): Promise<HandleEvent<FeedbackWithRelations>> {
  try {
    logger("deleteFeedback", { id: id.toString() });
    const feedback = await db.feedback.delete({
      where: { id },
      include: feedbackInclude,
    });
    return handleSuccess(feedback);
  } catch (e) {
    return handleError(e);
  }
}

// Get feedback received by a user
export async function getFeedbackForUser(
  userId: string,
  options?: {
    skip?: number;
    take?: number;
    status?: FeedbackStatus[];
    feedbackType?: FeedbackType[];
    organizationId?: string;
    valueId?: string; // Only feedback tagged with this org value
  },
): Promise<HandleEvent<{ feedbacks: FeedbackWithRelations[]; total: number }>> {
  try {
    logger("getFeedbackForUser", { userId, options });
    const where: Prisma.FeedbackWhereInput = {
      userId,
      ...(options?.status && { status: { in: options.status } }),
      ...(options?.feedbackType && {
        feedbackType: { in: options.feedbackType },
      }),
      ...(options?.organizationId && {
        organizationId: options.organizationId,
      }),
      ...(options?.valueId && {
        values: { some: { valueId: options.valueId } },
      }),
    };

    const [feedbacks, total] = await Promise.all([
      db.feedback.findMany({
        where,
        include: feedbackInclude,
        orderBy: { createdAt: "desc" },
        skip: options?.skip,
        take: options?.take ?? 20,
      }),
      db.feedback.count({ where }),
    ]);

    return handleSuccess({ feedbacks, total });
  } catch (e) {
    return handleError(e);
  }
}

const feedbackExportInclude = Prisma.validator<Prisma.FeedbackInclude>()({
  ...feedbackInclude,
  template: {
    select: {
      id: true,
      name: true,
      feedbackType: true,
      fields: { select: { id: true, label: true, type: true } },
    },
  },
});

export type FeedbackForExport = Prisma.FeedbackGetPayload<{
  include: typeof feedbackExportInclude;
}>;

// Every approved prop a user received, newest first, with the template's fields
// so answers can be labelled without a query per row
export async function getFeedbackExportForUser(
  userId: string,
): Promise<HandleEvent<FeedbackForExport[]>> {
  try {
    logger("getFeedbackExportForUser", { userId });
    // ponytail: loads every row in memory; page it if anyone passes ~5k props
    const feedbacks = await db.feedback.findMany({
      where: { userId, status: FeedbackStatus.APPROVED },
      include: feedbackExportInclude,
      orderBy: { createdAt: "desc" },
    });
    return handleSuccess(feedbacks);
  } catch (e) {
    return handleError(e);
  }
}

// Get feedback sent by a user
export async function getFeedbackByUser(
  submitterId: string,
  options?: {
    skip?: number;
    take?: number;
  },
): Promise<HandleEvent<{ feedbacks: FeedbackWithRelations[]; total: number }>> {
  try {
    logger("getFeedbackByUser", { submitterId, options });
    const where: Prisma.FeedbackWhereInput = { submitterId };

    const [feedbacks, total] = await Promise.all([
      db.feedback.findMany({
        where,
        include: feedbackInclude,
        orderBy: { createdAt: "desc" },
        skip: options?.skip,
        take: options?.take ?? 20,
      }),
      db.feedback.count({ where }),
    ]);

    return handleSuccess({ feedbacks, total });
  } catch (e) {
    return handleError(e);
  }
}

// Get feedback for an organization (admin view)
export async function getFeedbackForOrganization(
  organizationId: string,
  options?: {
    skip?: number;
    take?: number;
    status?: FeedbackStatus[];
    feedbackType?: FeedbackType[];
    userId?: string; // Filter by specific user
  },
): Promise<HandleEvent<{ feedbacks: FeedbackWithRelations[]; total: number }>> {
  try {
    logger("getFeedbackForOrganization", { organizationId, options });
    const where: Prisma.FeedbackWhereInput = {
      organizationId,
      entityId: null, // feedback about people; entity feedback lives on its entity
      ...(options?.status && { status: { in: options.status } }),
      ...(options?.feedbackType && {
        feedbackType: { in: options.feedbackType },
      }),
      ...(options?.userId && { userId: options.userId }),
    };

    const [feedbacks, total] = await Promise.all([
      db.feedback.findMany({
        where,
        include: feedbackInclude,
        orderBy: { createdAt: "desc" },
        skip: options?.skip,
        take: options?.take ?? 20,
      }),
      db.feedback.count({ where }),
    ]);

    return handleSuccess({ feedbacks, total });
  } catch (e) {
    return handleError(e);
  }
}

// Get pending moderation feedback for an organization
// excludeRecipientId: the moderator never sees pending feedback addressed to them
export async function getPendingModerationFeedback(
  organizationId: string,
  excludeRecipientId?: string,
): Promise<HandleEvent<FeedbackWithRelations[]>> {
  try {
    logger("getPendingModerationFeedback", { organizationId });
    const feedbacks = await db.feedback.findMany({
      where: {
        organizationId,
        status: "PENDING_MODERATION",
        // `not` alone would drop entity feedback (userId NULL), which any admin moderates
        ...(excludeRecipientId && {
          OR: [{ userId: null }, { userId: { not: excludeRecipientId } }],
        }),
      },
      include: feedbackInclude,
      orderBy: { createdAt: "asc" },
    });
    return handleSuccess(feedbacks);
  } catch (e) {
    return handleError(e);
  }
}

// Approve feedback (moderation). Matches only a pending item of the given org,
// so a cross-org, already-moderated or self-addressed id fails.
export async function approveFeedback(
  id: bigint,
  organizationId: string,
  moderatorId: string,
): Promise<HandleEvent<FeedbackWithRelations>> {
  try {
    logger("approveFeedback", { id: id.toString(), moderatorId });
    const feedback = await db.feedback.update({
      where: {
        id,
        organizationId,
        status: "PENDING_MODERATION",
        // nobody moderates feedback about themselves; entity feedback has no recipient
        OR: [{ userId: null }, { userId: { not: moderatorId } }],
      },
      data: {
        status: "APPROVED",
        moderatedById: moderatorId,
        moderatedAt: new Date(),
      },
      include: feedbackInclude,
    });
    return handleSuccess(feedback);
  } catch (e) {
    return handleError(e);
  }
}

// The recipient's one-tap answer to a prop. Matches only an approved item
// addressed to recipientId, so a sender, a stranger or a pending item fails.
// The answer can be changed; recipientRespondedAt keeps the first answer's time,
// and `first` is true only for the call that set it (one email to the giver).
export async function setRecipientResponse(
  feedbackId: bigint,
  recipientId: string,
  response: RecipientResponse,
): Promise<HandleEvent<{ feedback: FeedbackWithRelations; first: boolean }>> {
  try {
    logger("setRecipientResponse", { id: feedbackId.toString(), response });
    const where = {
      id: feedbackId,
      userId: recipientId,
      status: FeedbackStatus.APPROVED,
    };
    // One transaction: both writes commit or neither does (a failed second
    // write cannot leave `first` spent), and the row lock taken by the first
    // write keeps a concurrent answer from interleaving
    const result = await db.$transaction(async tx => {
      const firstSet = await tx.feedback.updateMany({
        where: { ...where, recipientRespondedAt: null },
        data: { recipientResponse: response, recipientRespondedAt: new Date() },
      });
      const feedback = await tx.feedback.update({
        where,
        data: { recipientResponse: response },
        include: feedbackInclude,
      });
      return { feedback, first: firstSet.count === 1 };
    });
    return handleSuccess(result);
  } catch (e) {
    return handleError(e);
  }
}

// Reject feedback (moderation). Same pending + org binding as approve.
export async function rejectFeedback(
  id: bigint,
  organizationId: string,
  moderatorId: string,
  reason?: string,
): Promise<HandleEvent<FeedbackWithRelations>> {
  try {
    logger("rejectFeedback", { id: id.toString(), moderatorId, reason });
    const feedback = await db.feedback.update({
      where: {
        id,
        organizationId,
        status: "PENDING_MODERATION",
        // nobody moderates feedback about themselves; entity feedback has no recipient
        OR: [{ userId: null }, { userId: { not: moderatorId } }],
      },
      data: {
        status: "REJECTED",
        moderatedById: moderatorId,
        moderatedAt: new Date(),
        rejectReason: reason,
      },
      include: feedbackInclude,
    });
    return handleSuccess(feedback);
  } catch (e) {
    return handleError(e);
  }
}

// Get feedback stats for a user
export async function getFeedbackStats(
  userId: string,
): Promise<HandleEvent<FeedbackStats>> {
  try {
    logger("getFeedbackStats", { userId });
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [received, sent, pendingModeration, recentCount, activeLinks] =
      await Promise.all([
        db.feedback.count({ where: { userId, status: "APPROVED" } }),
        db.feedback.count({ where: { submitterId: userId } }),
        db.feedback.count({ where: { userId, status: "PENDING_MODERATION" } }),
        db.feedback.count({
          where: {
            userId,
            status: "APPROVED",
            createdAt: { gte: thirtyDaysAgo },
          },
        }),
        // "Active" means enabled (isActive), matching the Links page's "Active
        // Links" section. Expiry/response caps are a per-submission check
        // (canLinkAcceptResponses), deliberately not folded in here so the
        // dashboard and the Links list always agree.
        db.feedbackLink.count({ where: { userId, isActive: true } }),
      ]);

    // Calculate average rating from fieldsData if rating field exists
    // This is a simplified version - in production you'd want to query the actual rating field
    const averageRating = null; // To be implemented based on template field structure

    return handleSuccess({
      received,
      sent,
      pendingModeration,
      averageRating,
      recentCount,
      activeLinks,
    });
  } catch (e) {
    return handleError(e);
  }
}

// Count each giver's props to a user over the last year, largest first.
// Only named givers count: anonymous props and advice are left out.
export async function getGiverCounts(
  userId: string,
): Promise<HandleEvent<number[]>> {
  try {
    logger("getGiverCounts", { userId });
    const oneYearAgo = new Date();
    oneYearAgo.setDate(oneYearAgo.getDate() - 365);

    const groups = await db.feedback.groupBy({
      by: ["submitterId"],
      where: {
        userId,
        status: "APPROVED",
        submitterId: { not: null },
        feedbackType: { not: FeedbackType.ADVICE },
        createdAt: { gte: oneYearAgo },
      },
      _count: true,
    });

    return handleSuccess(
      groups.map(group => group._count).sort((a, b) => b - a),
    );
  } catch (e) {
    return handleError(e);
  }
}

// When the submitter last gave each recipient props in an organization.
// Only the submitter's own named props count: anonymous props store no giver.
export async function getLastGivenAt(
  submitterId: string,
  organizationId: string,
  recipientIds: string[],
): Promise<HandleEvent<Record<string, Date>>> {
  try {
    logger("getLastGivenAt", { submitterId, organizationId });
    if (recipientIds.length === 0) return handleSuccess({});

    const groups = await db.feedback.groupBy({
      by: ["userId"],
      where: {
        submitterId,
        organizationId,
        entityId: null,
        userId: { in: recipientIds },
        status: { in: ["APPROVED", "PENDING_MODERATION"] },
      },
      _max: { createdAt: true },
    });

    const lastGiven: Record<string, Date> = {};
    for (const group of groups) {
      if (group.userId && group._max.createdAt) {
        lastGiven[group.userId] = group._max.createdAt;
      }
    }
    return handleSuccess(lastGiven);
  } catch (e) {
    return handleError(e);
  }
}

// Get organization feedback stats
export async function getOrganizationFeedbackStats(
  organizationId: string,
): Promise<HandleEvent<OrgFeedbackStats>> {
  try {
    logger("getOrganizationFeedbackStats", { organizationId });
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [
      received,
      sent,
      pendingModeration,
      recentCount,
      totalMembers,
      membersWithFeedback,
      feedbackByTypeRaw,
      activeLinks,
    ] = await Promise.all([
      db.feedback.count({
        where: { organizationId, entityId: null, status: "APPROVED" },
      }),
      db.feedback.count({
        where: {
          entityId: null,
          submitter: { organizations: { some: { organizationId } } },
        },
      }),
      db.feedback.count({
        where: { organizationId, entityId: null, status: "PENDING_MODERATION" },
      }),
      db.feedback.count({
        where: {
          organizationId,
          entityId: null,
          status: "APPROVED",
          createdAt: { gte: thirtyDaysAgo },
        },
      }),
      db.organizationMember.count({ where: { organizationId } }),
      db.feedback
        .groupBy({
          by: ["userId"],
          where: { organizationId, entityId: null },
          _count: true,
        })
        .then(res => res.length),
      db.feedback.groupBy({
        by: ["feedbackType"],
        where: { organizationId, entityId: null },
        _count: true,
      }),
      db.feedbackLink.count({ where: { organizationId, isActive: true } }),
    ]);

    const feedbackByType = feedbackByTypeRaw.reduce(
      (acc, item) => {
        acc[item.feedbackType] = item._count;
        return acc;
      },
      {} as Record<FeedbackType, number>,
    );

    return handleSuccess({
      received,
      sent,
      pendingModeration,
      averageRating: null,
      recentCount,
      activeLinks,
      totalMembers,
      membersWithFeedback,
      feedbackByType,
    });
  } catch (e) {
    return handleError(e);
  }
}

// Get recent feedback for dashboard
export async function getRecentFeedback(
  userId: string,
  limit: number = 5,
): Promise<HandleEvent<FeedbackWithRelations[]>> {
  try {
    logger("getRecentFeedback", { userId, limit });
    const feedbacks = await db.feedback.findMany({
      where: {
        userId,
        status: "APPROVED",
      },
      include: feedbackInclude,
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return handleSuccess(feedbacks);
  } catch (e) {
    return handleError(e);
  }
}

// One row of what an org admin may read. `giver` is null for anonymous props:
// the anonymous query never selects a giver column, so nothing about the giver
// can reach a page or a file. Rows carry no id and no time of day, only a
// period: the day for named props, the month for anonymous ones.
export type OrgReadableFeedback = {
  period: string; // "YYYY-MM-DD", or "YYYY-MM" when anonymous
  giver: {
    name: string | null;
    relationship: GiverRelationship | null;
    signedIn: boolean;
    isMember: boolean; // still a member of the org today
  } | null;
  recipient: { name: string; isMember: boolean };
  projects: string[]; // The recipient's clients and projects when it was written
  linkName: string | null;
  templateName: string;
  fields: { id: string; label: string; type: string }[];
  fieldsData: unknown;
  values: string[];
};

const orgReadableSelect = Prisma.validator<Prisma.FeedbackSelect>()({
  createdAt: true,
  fieldsData: true,
  userId: true,
  recipientProjects: true,
  user: { select: { firstName: true, lastName: true } },
  link: { select: { name: true } },
  template: {
    select: {
      name: true,
      fields: {
        select: { id: true, label: true, type: true },
        orderBy: { order: "asc" },
      },
    },
  },
  values: {
    select: { value: { select: { name: true } } },
    orderBy: { value: { order: "asc" } },
  },
});

const orgReadableGiverSelect = Prisma.validator<Prisma.FeedbackSelect>()({
  ...orgReadableSelect,
  relationship: true,
  submitterId: true,
  submitterNameSnapshot: true,
  submitterName: true,
  submitter: { select: { firstName: true, lastName: true } },
});

const fullName = (
  person: { firstName: string | null; lastName: string | null } | null,
): string => [person?.firstName, person?.lastName].filter(Boolean).join(" ");

const anonymousList: Prisma.FeedbackWhereInput = {
  visibility: "ANONYMOUS",
  linkPrivateSnapshot: false,
};
const namedList: Prisma.FeedbackWhereInput = {
  visibility: { in: ["ORGANIZATION", "PUBLIC"] },
};

// The rules of getOrgReadableFeedback below, shared with the lead's filter
function orgReadableWhere(
  organizationId: string,
  options: { anonymous?: boolean; project?: string; lead?: string[] },
): Prisma.FeedbackWhereInput {
  return {
    organizationId,
    userId: { not: null },
    status: "APPROVED",
    informsReviewsSnapshot: true,
    // The giver's form said admins can read it: props from before that
    // notice, or whose form did not carry it, stay out
    adminReadShownSnapshot: true,
    feedbackType: { not: "ADVICE" },
    ...(options.project && {
      recipientProjects: { has: options.project },
    }),
    // The lead's limit: the name filter above only narrows inside it
    ...(options.lead && {
      leadReadShownSnapshot: true,
      recipientProjectIds: { hasSome: options.lead },
    }),
    // Either list, or both when `anonymous` is left out
    ...(options.anonymous === undefined
      ? { OR: [anonymousList, namedList] }
      : options.anonymous
        ? anonymousList
        : namedList),
  };
}

/**
 * Feedback an org admin may read: approved props to people, given through the
 * org's links while the org declared that props may inform reviews (the
 * declaration frozen on each prop, so props written before it stay closed).
 * Private props, advice requests, and team or entity feedback stay out.
 *
 * `anonymous` picks one of two separate lists, so an anonymous prop is never
 * placed among a giver's named ones. Anonymous props through a private link
 * stay out too.
 *
 * `lead` narrows the same list to what a lead may read: props to people then
 * on one of the clients or projects they lead (by group id, never by name),
 * whose giver's form said so.
 */
export async function getOrgReadableFeedback(
  organizationId: string,
  options: {
    anonymous: boolean;
    project?: string; // Only props to people then on this client or project
    lead?: string[]; // Ids of the clients and projects the reader leads
    skip?: number;
    take?: number;
  },
): Promise<HandleEvent<{ feedbacks: OrgReadableFeedback[]; total: number }>> {
  try {
    logger("getOrgReadableFeedback", { organizationId, options });
    const where = orgReadableWhere(organizationId, options);
    const skip = options.skip ?? 0;
    const take = options.take ?? 25;
    const [named, namedTotal, anonymousIds] = await Promise.all([
      options.anonymous
        ? []
        : db.feedback.findMany({
            where,
            orderBy: { createdAt: "desc" },
            skip,
            take,
            select: orgReadableGiverSelect,
          }),
      options.anonymous ? 0 : db.feedback.count({ where }),
      options.anonymous
        ? db.feedback.findMany({ where, select: { id: true, createdAt: true } })
        : [],
    ]);
    // Anonymous props are paged by month, then by a keyed hash of the id:
    // neither a page boundary nor the order within a month says which was
    // written first. Keyed with a server secret, so an admin who knows some
    // ids (their own props) cannot compute the order and work back from it.
    // ponytail: sorts every matching id in memory; store a random sort key and
    // page in SQL once an org holds tens of thousands of anonymous props
    const pageIds = anonymousIds
      .map(f => ({
        id: f.id,
        month: f.createdAt.toISOString().slice(0, 7),
        hash: createHmac("sha256", constServer.AUTH_SECRET)
          .update(String(f.id))
          .digest("hex"),
      }))
      .sort(
        (a, b) =>
          b.month.localeCompare(a.month) || a.hash.localeCompare(b.hash),
      )
      .slice(skip, skip + take)
      .map(f => f.id);
    const anonymousById = new Map(
      (pageIds.length
        ? await db.feedback.findMany({
            where: { id: { in: pageIds } },
            select: { ...orgReadableSelect, id: true },
          })
        : []
      ).map(f => [f.id, f]),
    );
    const anonymous = pageIds.flatMap(id => anonymousById.get(id) ?? []);
    const total = options.anonymous ? anonymousIds.length : namedTotal;

    const userIds = [
      ...named.flatMap(f => [f.userId, f.submitterId]),
      ...anonymous.map(f => f.userId),
    ].filter((id): id is string => Boolean(id));
    const members = new Set(
      (
        await db.organizationMember.findMany({
          where: { organizationId, userId: { in: userIds } },
          select: { userId: true },
        })
      ).map(m => m.userId),
    );

    const shared = (
      f: Prisma.FeedbackGetPayload<{ select: typeof orgReadableSelect }>,
    ): Omit<OrgReadableFeedback, "period" | "giver"> => ({
      recipient: {
        name: fullName(f.user),
        isMember: Boolean(f.userId && members.has(f.userId)),
      },
      projects: f.recipientProjects,
      linkName: f.link?.name ?? null,
      templateName: f.template.name,
      fields: f.template.fields,
      fieldsData: f.fieldsData,
      values: f.values.map(v => v.value.name),
    });

    const feedbacks: OrgReadableFeedback[] = [
      ...named.map(f => ({
        ...shared(f),
        period: f.createdAt.toISOString().slice(0, 10),
        giver: {
          name:
            f.submitterNameSnapshot ||
            fullName(f.submitter) ||
            f.submitterName ||
            null,
          relationship: f.relationship,
          signedIn: Boolean(f.submitterId),
          isMember: Boolean(f.submitterId && members.has(f.submitterId)),
        },
      })),
      ...anonymous.map(f => ({
        ...shared(f),
        period: f.createdAt.toISOString().slice(0, 7),
        giver: null,
      })),
    ];
    return handleSuccess({ feedbacks, total });
  } catch (e) {
    return handleError(e);
  }
}

// Names for a lead's filter: those of the clients and projects they lead, plus
// every name frozen on a prop they may read, so a client's lead can pick one of
// its projects and a renamed project still finds the props written under its
// old name. The led ids stay the limit; a name only narrows inside it.
export async function getLeadFeedbackProjectNames(
  organizationId: string,
  led: { id: string; name: string }[],
): Promise<HandleEvent<string[]>> {
  try {
    logger("getLeadFeedbackProjectNames", { organizationId });
    const props = await db.feedback.findMany({
      where: orgReadableWhere(organizationId, {
        lead: led.map(group => group.id),
      }),
      select: { recipientProjects: true },
    });
    return handleSuccess(
      [
        ...new Set([
          ...led.map(group => group.name),
          ...props.flatMap(f => f.recipientProjects),
        ]),
      ].sort((a, b) => a.localeCompare(b)),
    );
  } catch (e) {
    return handleError(e);
  }
}
