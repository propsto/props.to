import { createLogger } from "@propsto/logger";
import { db } from "../db";
import { handleError } from "../utils/error-handling";
import { handleSuccess } from "../utils/success-handling";

const logger = createLogger("data");

export type DistributionRow = {
  members: number;
  withoutProps: number;
};

export type DistributionReport = {
  total: DistributionRow;
  groups: ({ id: string; name: string } & DistributionRow)[];
  levels: ({ id: string | null; name: string } & DistributionRow)[];
  untaggedValues: { id: string; name: string }[];
  // Number of active values, so the page can hide the values section
  activeValues: number;
};

/**
 * Counts-only distribution report for an org's admins: how many members
 * received no approved props since `since`, broken down by group and level,
 * and which active values no such prop was tagged with. Never returns names
 * of people; small-cell suppression is left to the page.
 */
export async function getDistributionReport(
  organizationId: string,
  since: Date,
): Promise<HandleEvent<DistributionReport>> {
  try {
    logger("getDistributionReport", { organizationId, since });

    // A prop to a person in this org: entity feedback belongs to the org,
    // and team-only feedback (no userId) reaches no one's record
    const propWhere = {
      organizationId,
      userId: { not: null },
      entityId: null,
      status: "APPROVED" as const,
      createdAt: { gte: since },
    };

    const [members, recipients, groups, levels, untaggedValues, activeValues] =
      await Promise.all([
        db.organizationMember.findMany({
          where: { organizationId },
          select: { userId: true, levelId: true },
        }),
        db.feedback.groupBy({
          by: ["userId"],
          where: propWhere,
        }),
        db.group.findMany({
          where: { organizationId },
          orderBy: { name: "asc" },
          select: { id: true, name: true, users: { select: { id: true } } },
        }),
        db.orgLevel.findMany({
          where: { organizationId, archivedAt: null },
          orderBy: [{ order: "asc" }, { name: "asc" }],
          select: { id: true, name: true },
        }),
        db.orgValue.findMany({
          where: {
            organizationId,
            archivedAt: null,
            feedbacks: { none: { feedback: propWhere } },
          },
          orderBy: [{ order: "asc" }, { name: "asc" }],
          select: { id: true, name: true },
        }),
        db.orgValue.count({ where: { organizationId, archivedAt: null } }),
      ]);

    const received = new Set(recipients.map(r => r.userId));
    const memberIds = new Set(members.map(m => m.userId));

    function row(userIds: string[]): DistributionRow {
      return {
        members: userIds.length,
        withoutProps: userIds.filter(id => !received.has(id)).length,
      };
    }

    // Members on an archived level keep it but are counted under "No level"
    const activeLevelIds = new Set(levels.map(l => l.id));
    function levelOf(levelId: string | null): string | null {
      return levelId && activeLevelIds.has(levelId) ? levelId : null;
    }

    return handleSuccess({
      total: row(members.map(m => m.userId)),
      groups: groups.map(g => ({
        id: g.id,
        name: g.name,
        ...row(g.users.map(u => u.id).filter(id => memberIds.has(id))),
      })),
      levels: [...levels, { id: null, name: "No level" }].map(l => ({
        id: l.id,
        name: l.name,
        ...row(
          members.filter(m => levelOf(m.levelId) === l.id).map(m => m.userId),
        ),
      })),
      untaggedValues,
      activeValues,
    });
  } catch (e) {
    return handleError(e);
  }
}
