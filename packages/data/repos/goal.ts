import { createLogger } from "@propsto/logger";
import { db, Prisma } from "../db";
import { handleError } from "../utils/error-handling";
import { handleSuccess } from "../utils/success-handling";
import { GoalStatus } from "@prisma/client";

const logger = createLogger("data");

// Types for goal data
export type GoalWithFeedback = Prisma.GoalGetPayload<{
  include: {
    user: {
      select: { id: true; firstName: true; lastName: true; image: true };
    };
    organization: { select: { id: true; name: true } };
    linkedFeedback: {
      include: {
        submitter: {
          select: { id: true; firstName: true; lastName: true; image: true };
        };
        template: { select: { name: true } };
      };
    };
  };
}>;

const goalInclude = Prisma.validator<Prisma.GoalInclude>()({
  user: { select: { id: true, firstName: true, lastName: true, image: true } },
  organization: { select: { id: true, name: true } },
  linkedFeedback: {
    include: {
      submitter: {
        select: { id: true, firstName: true, lastName: true, image: true },
      },
      template: { select: { name: true } },
    },
    where: { status: "APPROVED" },
    orderBy: { createdAt: "desc" },
    take: 10,
  },
});

// Create a goal
export async function createGoal(data: {
  userId: string;
  title: string;
  description?: string;
  targetDate?: Date;
  organizationId?: string;
  status?: GoalStatus;
}): Promise<HandleEvent<GoalWithFeedback>> {
  try {
    logger("createGoal", { userId: data.userId, title: data.title });
    const goal = await db.goal.create({
      data: {
        userId: data.userId,
        title: data.title,
        description: data.description,
        targetDate: data.targetDate,
        organizationId: data.organizationId,
        status: data.status ?? "NOT_STARTED",
      },
      include: goalInclude,
    });
    return handleSuccess(goal);
  } catch (e) {
    return handleError(e);
  }
}

// Get goal by ID
export async function getGoal(
  id: string,
): Promise<HandleEvent<GoalWithFeedback | null>> {
  try {
    logger("getGoal", { id });
    const goal = await db.goal.findUnique({
      where: { id },
      include: goalInclude,
    });
    return handleSuccess(goal);
  } catch (e) {
    return handleError(e);
  }
}

// Get goals for a user
export async function getUserGoals(
  userId: string,
  options?: {
    status?: GoalStatus[];
    organizationId?: string;
    skip?: number;
    take?: number;
  },
): Promise<HandleEvent<{ goals: GoalWithFeedback[]; total: number }>> {
  try {
    logger("getUserGoals", { userId, options });
    const where: Prisma.GoalWhereInput = {
      userId,
      ...(options?.status && { status: { in: options.status } }),
      ...(options?.organizationId !== undefined && {
        organizationId: options.organizationId,
      }),
    };

    const [goals, total] = await Promise.all([
      db.goal.findMany({
        where,
        include: goalInclude,
        orderBy: [
          { status: "asc" },
          { targetDate: "asc" },
          { createdAt: "desc" },
        ],
        skip: options?.skip,
        take: options?.take ?? 20,
      }),
      db.goal.count({ where }),
    ]);

    return handleSuccess({ goals, total });
  } catch (e) {
    return handleError(e);
  }
}

// Get goals for an organization
export async function getOrganizationGoals(
  organizationId: string,
  options?: {
    status?: GoalStatus[];
    userId?: string;
    skip?: number;
    take?: number;
  },
): Promise<HandleEvent<{ goals: GoalWithFeedback[]; total: number }>> {
  try {
    logger("getOrganizationGoals", { organizationId, options });
    const where: Prisma.GoalWhereInput = {
      organizationId,
      ...(options?.status && { status: { in: options.status } }),
      ...(options?.userId && { userId: options.userId }),
    };

    const [goals, total] = await Promise.all([
      db.goal.findMany({
        where,
        include: goalInclude,
        orderBy: [
          { status: "asc" },
          { targetDate: "asc" },
          { createdAt: "desc" },
        ],
        skip: options?.skip,
        take: options?.take ?? 20,
      }),
      db.goal.count({ where }),
    ]);

    return handleSuccess({ goals, total });
  } catch (e) {
    return handleError(e);
  }
}

// Get goal stats for a user
export async function getGoalStats(userId: string): Promise<
  HandleEvent<{
    total: number;
    completed: number;
    inProgress: number;
    notStarted: number;
    cancelled: number;
    averageProgress: number;
  }>
> {
  try {
    logger("getGoalStats", { userId });

    const [total, completed, inProgress, notStarted, cancelled, avgResult] =
      await Promise.all([
        db.goal.count({ where: { userId } }),
        db.goal.count({ where: { userId, status: "COMPLETED" } }),
        db.goal.count({ where: { userId, status: "IN_PROGRESS" } }),
        db.goal.count({ where: { userId, status: "NOT_STARTED" } }),
        db.goal.count({ where: { userId, status: "CANCELLED" } }),
        db.goal.aggregate({
          where: { userId, status: { not: "CANCELLED" } },
          _avg: { progress: true },
        }),
      ]);

    return handleSuccess({
      total,
      completed,
      inProgress,
      notStarted,
      cancelled,
      averageProgress: avgResult._avg.progress ?? 0,
    });
  } catch (e) {
    return handleError(e);
  }
}
