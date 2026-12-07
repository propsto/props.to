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

// Fewer people than this behind a median and the page shows no number
const MIN_MEDIAN_BASE = 5;

export type MedianMeasure = { median: number | null; basedOn: number };

export type ActivityReport = {
  givers30: { gave: number; members: number };
  daysToFirstGiven: MedianMeasure;
  giversPerRecipient90: MedianMeasure;
};

export function median(numbers: number[]): number | null {
  if (numbers.length === 0) return null;
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function measure(numbers: number[]): MedianMeasure {
  return {
    median: numbers.length < MIN_MEDIAN_BASE ? null : median(numbers),
    basedOn: numbers.length,
  };
}

/**
 * Three aggregate activity measures for an org's own admins: who gave props
 * in the last 30 days, how long members take to give their first, and how
 * many distinct people give to each recipient. Anonymous props store no
 * giver and are not counted. Never returns names of people.
 */
export async function getOrgActivityReport(
  organizationId: string,
): Promise<HandleEvent<ActivityReport>> {
  try {
    logger("getOrgActivityReport", { organizationId });

    const now = Date.now();
    const DAY = 24 * 60 * 60 * 1000;
    // A prop to a person: team-only feedback (no userId) is not counted
    const propWhere = {
      organizationId,
      userId: { not: null },
      entityId: null,
      status: "APPROVED" as const,
    };

    const members = await db.organizationMember.findMany({
      where: { organizationId },
      select: { userId: true, joinedAt: true },
    });
    const memberIds = members.map(m => m.userId);

    const [firstGiven, recentGivers, received90] = await Promise.all([
      db.feedback.groupBy({
        by: ["submitterId"],
        where: { ...propWhere, submitterId: { in: memberIds } },
        _min: { createdAt: true },
      }),
      db.feedback.groupBy({
        by: ["submitterId"],
        where: {
          ...propWhere,
          submitterId: { in: memberIds },
          createdAt: { gte: new Date(now - 30 * DAY) },
        },
      }),
      db.feedback.groupBy({
        by: ["userId", "submitterId"],
        where: {
          ...propWhere,
          userId: { in: memberIds },
          submitterId: { not: null },
          createdAt: { gte: new Date(now - 90 * DAY) },
        },
      }),
    ]);

    const joinedAt = new Map(members.map(m => [m.userId, m.joinedAt]));
    const daysToFirst = firstGiven.flatMap(row => {
      const joined = row.submitterId ? joinedAt.get(row.submitterId) : null;
      const first = row._min.createdAt;
      if (!joined || !first) return [];
      return [
        Math.max(0, Math.floor((first.getTime() - joined.getTime()) / DAY)),
      ];
    });

    const giversPerRecipient = new Map<string, number>();
    for (const row of received90) {
      if (!row.userId) continue;
      giversPerRecipient.set(
        row.userId,
        (giversPerRecipient.get(row.userId) ?? 0) + 1,
      );
    }

    return handleSuccess({
      givers30: { gave: recentGivers.length, members: members.length },
      daysToFirstGiven: measure(daysToFirst),
      giversPerRecipient90: measure([...giversPerRecipient.values()]),
    });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Approved props between two named people in an org since `since`, counted
 * per direction (giver to recipient). Anonymous props store no giver and are
 * excluded. The page turns these into pair statistics and never shows names.
 */
export async function getOrgPropPairs(
  organizationId: string,
  since: Date,
): Promise<
  HandleEvent<{ submitterId: string; userId: string; count: number }[]>
> {
  try {
    logger("getOrgPropPairs", { organizationId, since });

    const rows = await db.feedback.groupBy({
      by: ["submitterId", "userId"],
      where: {
        organizationId,
        entityId: null,
        status: "APPROVED",
        submitterId: { not: null },
        userId: { not: null },
        createdAt: { gte: since },
      },
      _count: true,
    });

    return handleSuccess(
      rows.flatMap(row =>
        row.submitterId && row.userId
          ? [
              {
                submitterId: row.submitterId,
                userId: row.userId,
                count: row._count,
              },
            ]
          : [],
      ),
    );
  } catch (e) {
    return handleError(e);
  }
}
