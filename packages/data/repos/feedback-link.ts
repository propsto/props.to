import { createLogger } from "@propsto/logger";
import { db, Prisma } from "../db";
import { handleError } from "../utils/error-handling";
import { handleSuccess } from "../utils/success-handling";
import { FeedbackType, FeedbackVisibility, LinkAudience } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";
import { BOOTSTRAP_IDS } from "../bootstrap";

const logger = createLogger("data");

// Types for feedback link data
export type FeedbackLinkWithRelations = Prisma.FeedbackLinkGetPayload<{
  include: typeof feedbackLinkInclude;
}>;

// Slugs are included so the app can build the public URL without extra queries
const feedbackLinkInclude = Prisma.validator<Prisma.FeedbackLinkInclude>()({
  user: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      image: true,
      slug: { select: { slug: true } },
      organizationSlugs: { select: { slug: true, scopedToOrgId: true } },
    },
  },
  template: {
    select: {
      id: true,
      name: true,
      feedbackType: true,
      fields: { orderBy: { order: "asc" } },
    },
  },
  organization: {
    select: { id: true, name: true, slug: { select: { slug: true } } },
  },
  group: { select: { id: true, name: true, slug: { select: { slug: true } } } },
  entity: {
    select: { id: true, name: true, slug: { select: { slug: true } } },
  },
  _count: { select: { feedbacks: true } },
});

// A link that can no longer take responses resolves to nothing on public pages
function openOrNull<
  T extends {
    isActive: boolean;
    expiresAt: Date | null;
    maxResponses: number | null;
    responseCount: number;
  },
>(link: T | null): T | null {
  if (!link || !link.isActive) return null;
  if (link.expiresAt && link.expiresAt < new Date()) return null;
  if (link.maxResponses && link.responseCount >= link.maxResponses) return null;
  return link;
}

// Generate a unique slug for feedback links
function generateLinkSlug(): string {
  return uuidv4().split("-")[0]; // Use first part of UUID (8 chars)
}

// Create a feedback link
export async function createFeedbackLink(data: {
  userId: string;
  templateId: string;
  name: string;
  slug?: string;
  organizationId?: string;
  groupId?: string;
  visibility?: FeedbackVisibility;
  feedbackType?: FeedbackType;
  expiresAt?: Date;
  maxResponses?: number;
  isHidden?: boolean;
}): Promise<HandleEvent<FeedbackLinkWithRelations>> {
  try {
    logger("createFeedbackLink", { userId: data.userId, name: data.name });
    const advice = isAdviceLink(data);
    if (advice) assertAdviceLinkShape(data);
    await assertTemplateUsable(data.templateId, {
      userId: data.userId,
      organizationId: data.organizationId,
      advice,
    });

    // Generate unique slug if not provided
    let slug = data.slug ?? generateLinkSlug();

    // Check for slug collision within same user+org context
    const existingSlug = await db.feedbackLink.findFirst({
      where: {
        slug,
        userId: data.userId,
        organizationId: data.organizationId ?? null,
      },
    });
    if (existingSlug) {
      // Regenerate if collision
      slug = generateLinkSlug();
    }

    const link = await db.feedbackLink.create({
      data: {
        slug,
        name: data.name,
        userId: data.userId,
        templateId: data.templateId,
        organizationId: data.organizationId,
        groupId: data.groupId,
        visibility: data.visibility ?? "PRIVATE",
        feedbackType: data.feedbackType ?? "RECOGNITION",
        expiresAt: data.expiresAt,
        maxResponses: data.maxResponses,
        isHidden: data.isHidden ?? false,
      },
      include: feedbackLinkInclude,
    });

    return handleSuccess(link);
  } catch (e) {
    return handleError(e);
  }
}

// Create a personal advice request: hidden from the public profile, answers
// private to the requester, and no organization, so no org policy, moderation
// queue or admin ever reads them
export async function createAdviceLink(
  userId: string,
  topic: string,
): Promise<HandleEvent<FeedbackLinkWithRelations>> {
  return createFeedbackLink({
    userId,
    name: `Advice on ${topic}`,
    templateId: BOOTSTRAP_IDS.adviceTemplate,
    feedbackType: "ADVICE",
    visibility: "PRIVATE",
    isHidden: true,
  });
}

// The user's personal link on the client template that can still take
// responses (active, not expired, not at its limit), if any
export async function getClientLink(
  userId: string,
): Promise<HandleEvent<FeedbackLinkWithRelations | null>> {
  try {
    logger("getClientLink", { userId });
    const links = await db.feedbackLink.findMany({
      where: {
        userId,
        organizationId: null,
        templateId: BOOTSTRAP_IDS.clientTemplate,
        isActive: true,
      },
      orderBy: { createdAt: "asc" },
      include: feedbackLinkInclude,
    });
    return handleSuccess(links.find(link => openOrNull(link)) ?? null);
  } catch (e) {
    return handleError(e);
  }
}

// The user's personal link for clients and other outside givers: reuses the
// open one on the client template, else creates it. No organization, so the
// open personal-link policy applies: any account, no moderation
export async function ensureClientLink(
  userId: string,
): Promise<HandleEvent<FeedbackLinkWithRelations>> {
  const existing = await getClientLink(userId);
  if (!existing.success) return existing;
  if (existing.data) return handleSuccess(existing.data);
  return createFeedbackLink({
    userId,
    name: "Client feedback",
    templateId: BOOTSTRAP_IDS.clientTemplate,
    visibility: "PRIVATE",
    isHidden: false,
  });
}

// Create a team feedback link: the group itself is the recipient (no userId),
// so submissions never land on a member's personal record. Template defaults
// to a system default when none is given.
export async function createGroupFeedbackLink(data: {
  groupId: string;
  organizationId: string;
  name: string;
  templateId?: string;
  slug?: string;
  visibility?: FeedbackVisibility;
  feedbackType?: FeedbackType;
}): Promise<HandleEvent<FeedbackLinkWithRelations>> {
  try {
    logger("createGroupFeedbackLink", {
      groupId: data.groupId,
      name: data.name,
    });
    assertNotAdvice(data.feedbackType);
    let templateId = data.templateId;
    if (templateId) {
      await assertTemplateUsable(templateId, {
        organizationId: data.organizationId,
      });
    } else {
      const fallback = await db.feedbackTemplate.findFirst({
        where: { id: BOOTSTRAP_IDS.propsTemplate, deletedAt: null },
        select: { id: true },
      });
      if (!fallback) throw new Error("No default template available");
      templateId = fallback.id;
    }

    // Slug is unique within the group (partial unique index); a concurrent
    // creation that wins the slug surfaces as P2002, retried with a fresh one
    let slug = data.slug ?? "team";
    const existingSlug = await db.feedbackLink.findFirst({
      where: { slug, groupId: data.groupId },
    });
    if (existingSlug) {
      slug = generateLinkSlug();
    }

    const createLink = async (linkSlug: string) =>
      db.feedbackLink.create({
        data: {
          slug: linkSlug,
          name: data.name,
          groupId: data.groupId,
          organizationId: data.organizationId,
          templateId,
          visibility: data.visibility ?? "PRIVATE",
          feedbackType: data.feedbackType ?? "RECOGNITION",
        },
        include: feedbackLinkInclude,
      });

    let link;
    try {
      link = await createLink(slug);
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002") throw e;
      link = await createLink(generateLinkSlug());
    }
    return handleSuccess(link);
  } catch (e) {
    return handleError(e);
  }
}

// An org's team links (group-recipient), for the admin takedown controls
export async function getOrganizationTeamLinks(organizationId: string): Promise<
  HandleEvent<
    Prisma.FeedbackLinkGetPayload<{
      include: {
        group: { select: { name: true; slug: { select: { slug: true } } } };
        template: { select: { name: true } };
        _count: { select: { feedbacks: true } };
      };
    }>[]
  >
> {
  try {
    logger("getOrganizationTeamLinks", { organizationId });
    const links = await db.feedbackLink.findMany({
      where: {
        organizationId,
        userId: null,
        entityId: null,
        groupId: { not: null },
      },
      include: {
        group: { select: { name: true, slug: { select: { slug: true } } } },
        template: { select: { name: true } },
        _count: { select: { feedbacks: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return handleSuccess(links);
  } catch (e) {
    return handleError(e);
  }
}

// Pause or resume a team link. Bound to the org and to team links only, so an
// admin can take a leaked team URL down without touching members' links.
export async function setGroupLinkActive(
  linkId: string,
  organizationId: string,
  isActive: boolean,
): Promise<HandleEvent<boolean>> {
  try {
    logger("setGroupLinkActive", { linkId, organizationId, isActive });
    const result = await db.feedbackLink.updateMany({
      where: {
        id: linkId,
        organizationId,
        userId: null,
        entityId: null,
        groupId: { not: null },
      },
      data: { isActive },
    });
    if (result.count === 0) {
      return handleError(new Error("Team link not found"));
    }
    return handleSuccess(true);
  } catch (e) {
    return handleError(e);
  }
}

// Get feedback link by ID
export async function getFeedbackLink(
  id: string,
): Promise<HandleEvent<FeedbackLinkWithRelations | null>> {
  try {
    logger("getFeedbackLink", { id });
    const link = await db.feedbackLink.findUnique({
      where: { id },
      include: feedbackLinkInclude,
    });
    return handleSuccess(link);
  } catch (e) {
    return handleError(e);
  }
}

// Get feedback link by slug (for public pages)
// Slug is unique per user+org context
export async function getFeedbackLinkBySlug(
  slug: string,
  userId: string,
  organizationId?: string | null,
): Promise<HandleEvent<FeedbackLinkWithRelations | null>> {
  try {
    logger("getFeedbackLinkBySlug", { slug, userId, organizationId });
    const link = await db.feedbackLink.findFirst({
      where: {
        slug,
        userId,
        organizationId: organizationId ?? null,
        // A managed link is a template members adopt, never a public URL
        isManaged: false,
      },
      include: feedbackLinkInclude,
    });

    return handleSuccess(openOrNull(link));
  } catch (e) {
    return handleError(e);
  }
}

// Create a link collecting feedback about an entity. It has no owner person
// (userId null), so no member's link list, removal or deletion touches it.
export async function createEntityFeedbackLink(data: {
  entityId: string;
  organizationId: string;
  templateId: string;
  name: string;
  slug?: string;
  audience?: LinkAudience;
}): Promise<HandleEvent<FeedbackLinkWithRelations>> {
  try {
    logger("createEntityFeedbackLink", { entityId: data.entityId });
    const template = await assertTemplateUsable(data.templateId, {
      organizationId: data.organizationId,
    });
    const slug = data.slug ?? generateLinkSlug();
    const taken = await db.feedbackLink.findFirst({
      where: { entityId: data.entityId, slug },
      select: { id: true },
    });
    if (taken) throw new Error("That link slug is already used");
    const link = await db.feedbackLink.create({
      data: {
        slug,
        name: data.name,
        entityId: data.entityId,
        organizationId: data.organizationId,
        templateId: data.templateId,
        feedbackType: template.feedbackType,
        // Entity links are public by design (see getFeedbackPolicy)
        visibility: "PUBLIC",
        audience: data.audience ?? "PUBLIC",
      },
      include: feedbackLinkInclude,
    });
    return handleSuccess(link);
  } catch (e) {
    return handleError(e);
  }
}

// Get an open feedback link by slug for an entity
export async function getEntityFeedbackLinkBySlug(
  slug: string,
  entityId: string,
): Promise<HandleEvent<FeedbackLinkWithRelations | null>> {
  try {
    logger("getEntityFeedbackLinkBySlug", { slug, entityId });
    const link = await db.feedbackLink.findFirst({
      where: { slug, entityId },
      include: feedbackLinkInclude,
    });
    return handleSuccess(openOrNull(link));
  } catch (e) {
    return handleError(e);
  }
}

// Get feedback link by slug for a group
export async function getGroupFeedbackLinkBySlug(
  slug: string,
  groupId: string,
): Promise<HandleEvent<FeedbackLinkWithRelations | null>> {
  try {
    logger("getGroupFeedbackLinkBySlug", { slug, groupId });
    const link = await db.feedbackLink.findFirst({
      where: {
        slug,
        groupId,
      },
      include: feedbackLinkInclude,
    });

    return handleSuccess(openOrNull(link));
  } catch (e) {
    return handleError(e);
  }
}

// Update feedback link
export async function updateFeedbackLink(
  id: string,
  data: {
    name?: string;
    templateId?: string;
    visibility?: FeedbackVisibility;
    feedbackType?: FeedbackType;
    expiresAt?: Date | null;
    maxResponses?: number | null;
    isActive?: boolean;
    isHidden?: boolean;
  },
): Promise<HandleEvent<FeedbackLinkWithRelations>> {
  try {
    logger("updateFeedbackLink", { id, data });
    const link = await db.feedbackLink.update({
      where: { id },
      data,
      include: feedbackLinkInclude,
    });
    return handleSuccess(link);
  } catch (e) {
    return handleError(e);
  }
}

// Delete feedback link. Scoped to the owner: another user's link id matches
// no row, so nothing is deleted and the result is not-found. Managed templates
// are changed through the managed-link functions.
export async function deleteFeedbackLink(
  id: string,
  userId: string,
): Promise<HandleEvent<{ id: string }>> {
  try {
    logger("deleteFeedbackLink", { id, userId });
    const { count } = await db.feedbackLink.deleteMany({
      where: { id, userId, isManaged: false },
    });
    if (count === 0) throw new Error("Link not found");
    return handleSuccess({ id });
  } catch (e) {
    return handleError(e);
  }
}

// Get all feedback links for a user
export async function getUserFeedbackLinks(
  userId: string,
  options?: {
    organizationId?: string | null; // null = personal links only
    isActive?: boolean;
    isHidden?: boolean;
    excludeHidden?: boolean; // For public profile pages - exclude hidden links
    skip?: number;
    take?: number;
  },
): Promise<HandleEvent<{ links: FeedbackLinkWithRelations[]; total: number }>> {
  try {
    logger("getUserFeedbackLinks", { userId, options });
    const where: Prisma.FeedbackLinkWhereInput = {
      userId,
      // Managed templates are org resources; they are listed by the admin and adoption queries
      isManaged: false,
      ...(options?.organizationId !== undefined && {
        organizationId: options.organizationId,
      }),
      ...(options?.isActive !== undefined && { isActive: options.isActive }),
      ...(options?.isHidden !== undefined && { isHidden: options.isHidden }),
      ...(options?.excludeHidden && { isHidden: false }),
    };

    const [links, total] = await Promise.all([
      db.feedbackLink.findMany({
        where,
        include: feedbackLinkInclude,
        orderBy: { createdAt: "desc" },
        skip: options?.skip,
        take: options?.take ?? 20,
      }),
      db.feedbackLink.count({ where }),
    ]);

    return handleSuccess({ links, total });
  } catch (e) {
    return handleError(e);
  }
}

// Get feedback links for an organization
export async function getOrganizationFeedbackLinks(
  organizationId: string,
  options?: {
    isActive?: boolean;
    // For the public org page: active member links listed on profiles only
    // (no hidden, managed or group links)
    publicOnly?: boolean;
    skip?: number;
    take?: number;
  },
): Promise<HandleEvent<{ links: FeedbackLinkWithRelations[]; total: number }>> {
  try {
    logger("getOrganizationFeedbackLinks", { organizationId, options });
    const where: Prisma.FeedbackLinkWhereInput = {
      organizationId,
      // Member and group links only; entity links are listed on their entity
      entityId: null,
      ...(options?.isActive !== undefined && { isActive: options.isActive }),
      ...(options?.publicOnly && {
        isActive: true,
        isHidden: false,
        isManaged: false,
        groupId: null,
        // Leave out members who opted out of a public profile
        user: {
          OR: [
            { privacySettings: { is: null } },
            { privacySettings: { is: { profileVisibility: "PUBLIC" } } },
          ],
        },
      }),
    };

    const [links, total] = await Promise.all([
      db.feedbackLink.findMany({
        where,
        include: feedbackLinkInclude,
        orderBy: { createdAt: "desc" },
        skip: options?.skip,
        take: options?.take ?? 20,
      }),
      db.feedbackLink.count({ where }),
    ]);

    return handleSuccess({ links, total });
  } catch (e) {
    return handleError(e);
  }
}

// Deactivate a feedback link (pause), scoped to the owner like deleteFeedbackLink
export async function deactivateFeedbackLink(
  id: string,
  userId: string,
): Promise<HandleEvent<{ id: string }>> {
  try {
    logger("deactivateFeedbackLink", { id, userId });
    const { count } = await db.feedbackLink.updateMany({
      where: { id, userId, isManaged: false },
      data: { isActive: false },
    });
    if (count === 0) throw new Error("Link not found");
    return handleSuccess({ id });
  } catch (e) {
    return handleError(e);
  }
}

// Activate a feedback link (resume), scoped to the owner like deleteFeedbackLink
export async function activateFeedbackLink(
  id: string,
  userId: string,
): Promise<HandleEvent<{ id: string }>> {
  try {
    logger("activateFeedbackLink", { id, userId });
    const { count } = await db.feedbackLink.updateMany({
      where: { id, userId, isManaged: false },
      data: { isActive: true },
    });
    if (count === 0) throw new Error("Link not found");
    return handleSuccess({ id });
  } catch (e) {
    return handleError(e);
  }
}

// Check if a link can accept more responses
export async function canLinkAcceptResponses(
  linkId: string,
): Promise<HandleEvent<boolean>> {
  try {
    logger("canLinkAcceptResponses", { linkId });
    const link = await db.feedbackLink.findUnique({
      where: { id: linkId },
      select: {
        isActive: true,
        expiresAt: true,
        maxResponses: true,
        responseCount: true,
      },
    });

    if (!link) {
      return handleSuccess(false);
    }

    const now = new Date();
    if (!link.isActive) {
      return handleSuccess(false);
    }
    if (link.expiresAt && link.expiresAt < now) {
      return handleSuccess(false);
    }
    if (link.maxResponses && link.responseCount >= link.maxResponses) {
      return handleSuccess(false);
    }

    return handleSuccess(true);
  } catch (e) {
    return handleError(e);
  }
}

// Check if a feedback link slug is available for a user
export async function checkFeedbackLinkSlugAvailable(
  slug: string,
  userId: string,
  organizationId?: string,
): Promise<HandleEvent<boolean>> {
  try {
    logger("checkFeedbackLinkSlugAvailable", { slug, userId, organizationId });

    const existing = await db.feedbackLink.findFirst({
      where: {
        slug,
        userId,
        organizationId: organizationId ?? null,
      },
    });

    return handleSuccess(!existing);
  } catch (e) {
    return handleError(e);
  }
}

// ============= MANAGED LINKS =============

// Type for managed links with adoption stats
export type ManagedFeedbackLinkWithStats = Prisma.FeedbackLinkGetPayload<{
  include: {
    managedBy: {
      select: { id: true; firstName: true; lastName: true };
    };
    template: { select: { id: true; name: true; feedbackType: true } };
    organization: { select: { id: true; name: true } };
    _count: { select: { adoptedLinks: true; feedbacks: true } };
  };
}>;

const managedLinkInclude = Prisma.validator<Prisma.FeedbackLinkInclude>()({
  managedBy: { select: { id: true, firstName: true, lastName: true } },
  template: { select: { id: true, name: true, feedbackType: true } },
  organization: { select: { id: true, name: true } },
  _count: { select: { adoptedLinks: true, feedbacks: true } },
});

// A managed link may only use a system default template or one assigned to the org
// A template is usable if it is a default, assigned to the user, or assigned to the org
// Advice answers are private to the person who asked: an advice link is only
// ever personal, hidden and private, and no shared, team, entity or managed
// link may carry the advice type or template
function isAdviceLink(data: {
  templateId: string;
  feedbackType?: FeedbackType;
}): boolean {
  return (
    data.feedbackType === "ADVICE" ||
    data.templateId === BOOTSTRAP_IDS.adviceTemplate
  );
}

function assertAdviceLinkShape(data: {
  templateId: string;
  feedbackType?: FeedbackType;
  organizationId?: string;
  groupId?: string;
  visibility?: FeedbackVisibility;
  isHidden?: boolean;
}): void {
  if (
    data.templateId !== BOOTSTRAP_IDS.adviceTemplate ||
    data.feedbackType !== "ADVICE" ||
    data.organizationId ||
    data.groupId ||
    data.visibility !== "PRIVATE" ||
    data.isHidden !== true
  ) {
    throw new Error("Advice links are personal, hidden and private");
  }
}

function assertNotAdvice(feedbackType?: FeedbackType): void {
  if (feedbackType === "ADVICE") {
    throw new Error("Advice links are personal, hidden and private");
  }
}

async function assertTemplateUsable(
  templateId: string,
  scope: { userId?: string; organizationId?: string; advice?: boolean },
): Promise<{ feedbackType: FeedbackType }> {
  const template = await db.feedbackTemplate.findFirst({
    where: {
      id: templateId,
      deletedAt: null,
      OR: [
        { isDefault: true },
        // The advice template is not a default: only the advice flow reaches it
        ...(scope.advice ? [{ id: BOOTSTRAP_IDS.adviceTemplate }] : []),
        ...(scope.userId ? [{ users: { some: { id: scope.userId } } }] : []),
        ...(scope.organizationId
          ? [{ organizations: { some: { id: scope.organizationId } } }]
          : []),
      ],
    },
    select: { feedbackType: true },
  });
  if (!template) throw new Error("Template not found for this organization");
  return template;
}

// Create a managed feedback link
export async function createManagedFeedbackLink(data: {
  organizationId: string;
  managedByUserId: string; // Admin who creates it
  templateId: string;
  name: string;
  slug?: string;
  visibility?: FeedbackVisibility;
  feedbackType?: FeedbackType;
  isHidden?: boolean;
}): Promise<HandleEvent<ManagedFeedbackLinkWithStats>> {
  try {
    logger("createManagedFeedbackLink", {
      organizationId: data.organizationId,
      name: data.name,
    });
    assertNotAdvice(data.feedbackType);
    await assertTemplateUsable(data.templateId, {
      organizationId: data.organizationId,
    });

    // Generate unique slug if not provided
    let slug = data.slug ?? generateLinkSlug();

    // For managed links, we use a special "system" user context for the slug uniqueness
    // The managedByUserId owns the link, but it's an org-level resource
    const link = await db.feedbackLink.create({
      data: {
        slug,
        name: data.name,
        userId: data.managedByUserId, // The admin who creates it is the owner
        templateId: data.templateId,
        organizationId: data.organizationId,
        visibility: data.visibility ?? "ORGANIZATION",
        feedbackType: data.feedbackType ?? "RECOGNITION",
        isHidden: data.isHidden ?? false,
        isManaged: true,
        managedByUserId: data.managedByUserId,
      },
      include: managedLinkInclude,
    });

    return handleSuccess(link);
  } catch (e) {
    return handleError(e);
  }
}

// Get all managed links for an organization
export async function getOrganizationManagedLinks(
  organizationId: string,
  options?: {
    skip?: number;
    take?: number;
  },
): Promise<
  HandleEvent<{ links: ManagedFeedbackLinkWithStats[]; total: number }>
> {
  try {
    logger("getOrganizationManagedLinks", { organizationId, options });
    const where: Prisma.FeedbackLinkWhereInput = {
      organizationId,
      isManaged: true,
    };

    const [links, total] = await Promise.all([
      db.feedbackLink.findMany({
        where,
        include: managedLinkInclude,
        orderBy: { createdAt: "desc" },
        skip: options?.skip,
        take: options?.take ?? 20,
      }),
      db.feedbackLink.count({ where }),
    ]);

    return handleSuccess({ links, total });
  } catch (e) {
    return handleError(e);
  }
}

// Adopt a managed link - create a personal copy for the employee
export async function adoptManagedLink(data: {
  sourceManagedId: string; // The managed link to adopt from
  userId: string; // The employee adopting the link
  slug?: string; // Optional custom slug for their adopted link
}): Promise<HandleEvent<FeedbackLinkWithRelations>> {
  try {
    logger("adoptManagedLink", {
      sourceManagedId: data.sourceManagedId,
      userId: data.userId,
    });

    // Get the managed link
    const managedLink = await db.feedbackLink.findUnique({
      where: { id: data.sourceManagedId },
      include: { organization: true },
    });

    if (!managedLink) {
      return handleError(new Error("Managed link not found"));
    }

    if (!managedLink.isManaged) {
      return handleError(new Error("This is not a managed link"));
    }

    // A paused managed link cannot be adopted; a copy would not stay paused
    if (!managedLink.isActive) {
      return handleError(new Error("This managed link is paused"));
    }

    // Verify user is a member of the organization
    const membership = await db.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: data.userId,
          organizationId: managedLink.organizationId!,
        },
      },
    });

    if (!membership) {
      return handleError(
        new Error("User is not a member of this organization"),
      );
    }

    // Check if user already adopted this managed link
    const existingAdoption = await db.feedbackLink.findFirst({
      where: {
        sourceManagedId: data.sourceManagedId,
        userId: data.userId,
      },
    });

    if (existingAdoption) {
      return handleError(new Error("You have already adopted this link"));
    }

    // Generate or use provided slug
    let slug = data.slug ?? generateLinkSlug();

    // Check for slug collision
    const existingSlug = await db.feedbackLink.findFirst({
      where: {
        slug,
        userId: data.userId,
        organizationId: managedLink.organizationId,
      },
    });
    if (existingSlug) {
      slug = generateLinkSlug();
    }

    // Create the adopted link
    const adoptedLink = await db.feedbackLink.create({
      data: {
        slug,
        name: managedLink.name,
        userId: data.userId,
        templateId: managedLink.templateId,
        organizationId: managedLink.organizationId,
        visibility: managedLink.visibility,
        feedbackType: managedLink.feedbackType,
        isHidden: managedLink.isHidden,
        isManaged: false, // Adopted links are not managed
        sourceManagedId: data.sourceManagedId,
      },
      include: feedbackLinkInclude,
    });

    return handleSuccess(adoptedLink);
  } catch (e) {
    return handleError(e);
  }
}

// Get managed links available for a user to adopt
export async function getAvailableManagedLinks(
  userId: string,
  organizationId: string,
): Promise<
  HandleEvent<{
    available: ManagedFeedbackLinkWithStats[];
    adopted: FeedbackLinkWithRelations[];
  }>
> {
  try {
    logger("getAvailableManagedLinks", { userId, organizationId });

    // Get all managed links for the org
    const managedLinks = await db.feedbackLink.findMany({
      where: {
        organizationId,
        isManaged: true,
        isActive: true,
      },
      include: managedLinkInclude,
    });

    // Get links the user has already adopted from managed links
    const adoptedLinks = await db.feedbackLink.findMany({
      where: {
        userId,
        organizationId,
        sourceManagedId: { not: null },
      },
      include: feedbackLinkInclude,
    });

    // Filter out already adopted managed links
    const adoptedSourceIds = new Set(
      adoptedLinks.map(l => l.sourceManagedId).filter(Boolean),
    );
    const available = managedLinks.filter(ml => !adoptedSourceIds.has(ml.id));

    return handleSuccess({ available, adopted: adoptedLinks });
  } catch (e) {
    return handleError(e);
  }
}

// Update a managed link (admin only)
export async function updateManagedFeedbackLink(
  id: string,
  organizationId: string,
  data: {
    name?: string;
    templateId?: string;
    visibility?: FeedbackVisibility;
    feedbackType?: FeedbackType;
    isActive?: boolean;
    isHidden?: boolean;
  },
): Promise<HandleEvent<ManagedFeedbackLinkWithStats>> {
  try {
    logger("updateManagedFeedbackLink", { id, organizationId, data });
    assertNotAdvice(data.feedbackType);
    if (data.templateId)
      await assertTemplateUsable(data.templateId, { organizationId });
    const link = await db.feedbackLink.update({
      where: { id, organizationId, isManaged: true },
      data,
      include: managedLinkInclude,
    });
    return handleSuccess(link);
  } catch (e) {
    return handleError(e);
  }
}

// Delete a managed link (also removes adoption references)
export async function deleteManagedFeedbackLink(
  id: string,
  organizationId: string,
): Promise<HandleEvent<ManagedFeedbackLinkWithStats>> {
  try {
    logger("deleteManagedFeedbackLink", { id, organizationId });

    // Clear the sourceManagedId from adopted links first
    await db.feedbackLink.updateMany({
      where: { sourceManagedId: id, organizationId },
      data: { sourceManagedId: null },
    });

    const link = await db.feedbackLink.delete({
      where: { id, organizationId, isManaged: true },
      include: managedLinkInclude,
    });
    return handleSuccess(link);
  } catch (e) {
    return handleError(e);
  }
}

// Get adoption stats for a managed link
export async function getManagedLinkAdoptionStats(
  managedLinkId: string,
): Promise<
  HandleEvent<{
    totalAdoptions: number;
    totalResponses: number;
    adoptedBy: Array<{
      userId: string | null;
      userName: string;
      linkId: string;
      responseCount: number;
    }>;
  }>
> {
  try {
    logger("getManagedLinkAdoptionStats", { managedLinkId });

    const adoptedLinks = await db.feedbackLink.findMany({
      where: { sourceManagedId: managedLinkId },
      include: {
        user: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    const totalResponses = adoptedLinks.reduce(
      (sum, link) => sum + link.responseCount,
      0,
    );

    const adoptedBy = adoptedLinks.map(link => ({
      userId: link.userId,
      userName:
        [link.user?.firstName, link.user?.lastName].filter(Boolean).join(" ") ||
        "Unknown",
      linkId: link.id,
      responseCount: link.responseCount,
    }));

    return handleSuccess({
      totalAdoptions: adoptedLinks.length,
      totalResponses,
      adoptedBy,
    });
  } catch (e) {
    return handleError(e);
  }
}

// Every org member gets a link to receive feedback on, so colleagues can give
// props from day one. No-op when they already have a personal (non-group) link
// in the org. Uses the org's default template, else Quick Props; when members
// may only use org-provided templates, only a template assigned to the org.
export async function ensureOrgFeedbackLink(
  userId: string,
  organizationId: string,
): Promise<HandleEvent<{ id: string } | null>> {
  try {
    logger("ensureOrgFeedbackLink", { userId, organizationId });
    const existing = await db.feedbackLink.findFirst({
      where: {
        userId,
        organizationId,
        groupId: null,
        isActive: true,
        isManaged: false,
      },
      select: { id: true },
    });
    if (existing) return handleSuccess(null);

    const [user, org] = await Promise.all([
      db.user.findUnique({
        where: { id: userId },
        select: { firstName: true },
      }),
      db.organization.findUnique({
        where: { id: organizationId },
        select: {
          name: true,
          feedbackSettings: {
            select: { defaultTemplateId: true, allowMemberFormCreation: true },
          },
        },
      }),
    ]);
    if (!org) return handleSuccess(null);
    const candidates = [
      org.feedbackSettings?.defaultTemplateId,
      BOOTSTRAP_IDS.propsTemplate,
    ].filter((id): id is string => Boolean(id));
    const templates = await db.feedbackTemplate.findMany({
      where: {
        id: { in: candidates },
        deletedAt: null,
        ...(org.feedbackSettings?.allowMemberFormCreation === false && {
          organizations: { some: { id: organizationId } },
        }),
      },
      select: { id: true, feedbackType: true },
    });
    const template = candidates
      .map(id => templates.find(t => t.id === id))
      .find(Boolean);
    if (!template) return handleSuccess(null);

    const link = await db.feedbackLink.create({
      data: {
        slug: generateLinkSlug(),
        name: user?.firstName ? `${user.firstName} at ${org.name}` : org.name,
        userId,
        organizationId,
        templateId: template.id,
        feedbackType: template.feedbackType,
      },
      select: { id: true },
    });
    return handleSuccess(link);
  } catch (e) {
    return handleError(e);
  }
}
