"use server";

import { loadOr } from "@/lib/repo-result";
import {
  createFeedback,
  getFeedbackLink,
  getOrgValues,
} from "@propsto/data/repos";
import {
  GiverRelationship,
  type FeedbackVisibility,
  type Prisma,
} from "@propsto/data/shared";
import { checkFeedbackRateLimit } from "@propsto/data";
import {
  notifyFeedbackRecipient,
  notifyTeamFeedbackAdmins,
} from "@/lib/feedback-email";
import { auth } from "@/server/auth.server";
import {
  feedbackRefusal,
  getFeedbackPolicy,
  giverId,
} from "@/lib/feedback-policy";
import { z } from "zod";
import { createLogger } from "@propsto/logger";
import { validateFieldAnswers } from "@/lib/template-fields";

const logger = createLogger("app:feedback");

// Constants for input limits
const MAX_FIELD_TEXT_LENGTH = 10000;
const MAX_CONTEXT_LENGTH = 300; // Feedback.context is VARCHAR(300)

/**
 * Strips HTML tags from a string to prevent XSS attacks.
 * Uses a simple regex approach safe for server-side sanitization.
 */
function stripHtmlTags(input: string): string {
  return input.replace(/<[^>]*>/g, "").trim();
}

/**
 * Sanitizes a text field by stripping HTML and limiting length.
 */
function sanitizeText(
  input: string | undefined,
  maxLength: number,
): string | undefined {
  if (!input) return undefined;
  const stripped = stripHtmlTags(input);
  return stripped.slice(0, maxLength);
}

/**
 * Recursively sanitizes string values in JSON data.
 */
function sanitizeFieldsData(
  data: Prisma.InputJsonValue,
): Prisma.InputJsonValue {
  if (typeof data === "string") {
    return sanitizeText(data, MAX_FIELD_TEXT_LENGTH) ?? "";
  }
  if (Array.isArray(data)) {
    return data.map(sanitizeFieldsData);
  }
  if (data !== null && typeof data === "object") {
    const sanitized: Record<string, Prisma.InputJsonValue> = {};
    for (const [key, value] of Object.entries(data)) {
      sanitized[key] = sanitizeFieldsData(value as Prisma.InputJsonValue);
    }
    return sanitized;
  }
  return data;
}

// Input validation schema
const submitFeedbackSchema = z.object({
  linkId: z.string().cuid(), // FeedbackLink.id is @default(cuid())
  isAnonymous: z.boolean(),
  fieldsData: z.unknown().transform(data => {
    return sanitizeFieldsData(data as Prisma.InputJsonValue);
  }),
  valueIds: z.array(z.string().cuid()).max(50).optional(),
  // Entity links: what the visitor was looking at (?context=); person and
  // team links: the project or engagement the giver typed. Plain text.
  // Over-long input is cut, not refused: the visitor may not have typed it.
  context: z
    .string()
    .max(2000)
    .transform(
      s =>
        sanitizeText(s.replace(/\s+/g, " "), MAX_CONTEXT_LENGTH) || undefined,
    )
    .optional(),
  relationship: z.nativeEnum(GiverRelationship).optional(),
  // The form showed "props may inform performance reviews"
  informsReviewsShown: z.boolean().optional(),
  // The form also said the org's admins can read the prop
  adminReadShown: z.boolean().optional(),
  // And that the leads of the recipient's clients and projects can
  leadReadShown: z.boolean().optional(),
});

interface SubmitFeedbackInput {
  linkId: string;
  isAnonymous: boolean;
  fieldsData: Prisma.InputJsonValue;
  valueIds?: string[];
  context?: string;
  relationship?: GiverRelationship;
  informsReviewsShown?: boolean;
  adminReadShown?: boolean;
  leadReadShown?: boolean;
}

interface SubmitFeedbackResult {
  success: boolean;
  error?: string;
}

export async function submitFeedbackAction(
  input: SubmitFeedbackInput,
): Promise<SubmitFeedbackResult> {
  // Validate and sanitize input
  const parseResult = submitFeedbackSchema.safeParse(input);
  if (!parseResult.success) {
    logger("Invalid feedback submission input:", parseResult.error.flatten());
    return { success: false, error: "Invalid input" };
  }
  const sanitizedInput = parseResult.data;

  // Rate limit per link+IP (with a per-IP ceiling), after validation so the
  // key is a well-formed link id
  const rateLimitResult = await checkFeedbackRateLimit(sanitizedInput.linkId);
  if (!rateLimitResult.success) {
    return {
      success: false,
      error: "Too many requests. Please try again later.",
    };
  }
  // Get the link to verify it exists and get related data
  const linkResult = await getFeedbackLink(sanitizedInput.linkId);
  if (!linkResult.success || !linkResult.data) {
    return { success: false, error: "Feedback link not found" };
  }

  const link = linkResult.data;

  // A managed link is a template; only its adopted copies take feedback
  if (link.isManaged) {
    return { success: false, error: "Feedback link not found" };
  }

  // Check if link is still active
  if (!link.isActive) {
    return { success: false, error: "This feedback link is no longer active" };
  }

  // Check expiration
  if (link.expiresAt && new Date(link.expiresAt) < new Date()) {
    return { success: false, error: "This feedback link has expired" };
  }

  // Check max responses
  if (link.maxResponses && link.responseCount >= link.maxResponses) {
    return {
      success: false,
      error: "This feedback link has reached its maximum responses",
    };
  }

  // Answers must match the template that drives the form
  const answers = validateFieldAnswers(
    link.template.fields,
    sanitizedInput.fieldsData,
  );
  if (answers.error !== undefined) {
    return { success: false, error: answers.error };
  }
  const fieldsData = answers.data;

  // Effective anonymity: the toggle or an ANONYMOUS link; the org policy and the
  // stored submitter fields must follow it, not just the toggle
  const isAnonymous =
    sanitizedInput.isAnonymous || link.visibility === "ANONYMOUS";
  const visibility: FeedbackVisibility = isAnonymous
    ? "ANONYMOUS"
    : link.visibility;

  // Every giver has a finished account (the policy refuses the signed-out,
  // and giverId counts an account with no name yet as one); then the org
  // settings: feedback enabled, members-only, anonymous allowed
  const session = await auth();
  // A policy that can't be read refuses: its defaults would skip moderation
  const policy = await getFeedbackPolicy(link, giverId(session?.user)).catch(
    () => null,
  );
  if (!policy) {
    return { success: false, error: "Something went wrong. Please try again." };
  }
  const refusal = feedbackRefusal(policy, isAnonymous);
  if (refusal) {
    return { success: false, error: refusal };
  }

  // Value tags must be values of the link's org; personal links have none
  const valueIds = [...new Set(sanitizedInput.valueIds ?? [])];
  let valueNames: string[] = [];
  if (valueIds.length > 0) {
    const orgValues = link.organizationId
      ? await getOrgValues(link.organizationId)
      : null;
    const tagged = loadOr(orgValues, []).filter(v => valueIds.includes(v.id));
    if (tagged.length !== valueIds.length) {
      return { success: false, error: "Invalid input" };
    }
    valueNames = tagged.map(v => v.name);
  }

  // Create the feedback
  // Entity and team feedback have no recipient person: entity feedback belongs
  // to the entity, team feedback to the group (groupId is passed below)
  const recipient = link.entityId
    ? { entityId: link.entityId }
    : link.userId
      ? { userId: link.userId }
      : {};
  const feedbackResult = await createFeedback({
    ...recipient,
    // Entity links: ?context=. Person and team links: the typed project,
    // dropped on anonymous props like the relationship (both can identify
    // an anonymous giver)
    context: link.entityId || !isAnonymous ? sanitizedInput.context : undefined,
    // Entity links: a signed-in member of the entity's org is an insider,
    // named or anonymous; never merged with outside feedback
    source: link.entityId
      ? policy.isMember
        ? "INTERNAL"
        : "EXTERNAL"
      : undefined,
    relationship: isAnonymous ? undefined : sanitizedInput.relationship,
    // The giver's account is recorded, so their name comes from it and their
    // Sent list shows the prop; anonymous stays unlinked
    submitterId: isAnonymous ? undefined : session?.user?.id,
    feedbackType: link.feedbackType,
    visibility,
    status: policy.moderated ? "PENDING_MODERATION" : "APPROVED",
    templateId: link.templateId,
    linkId: link.id,
    organizationId: link.organizationId ?? undefined,
    groupId: link.groupId ?? undefined,
    fieldsData,
    valueIds,
    // A form without the field showed no Yes
    informsReviewsShown: sanitizedInput.informsReviewsShown ?? false,
    adminReadShown: sanitizedInput.adminReadShown ?? false,
    leadReadShown: sanitizedInput.leadReadShown ?? false,
  });

  if (!feedbackResult.success) {
    return {
      success: false,
      error: feedbackResult.error?.includes("maximum responses")
        ? "This feedback link has reached its maximum responses"
        : feedbackResult.error?.includes("review declaration changed")
          ? "The organization now says props may inform performance reviews. Reload the page to read the notice before sending."
          : /(admin|lead)-read notice changed/.test(feedbackResult.error ?? "")
            ? "This link's settings changed while you were writing. Reload the page to read the notice before sending."
            : "Failed to submit feedback",
    };
  }

  const senderName = feedbackResult.data?.submitterNameSnapshot;
  // Moderated feedback notifies on approval instead. Team feedback goes to the
  // group's leads; person feedback to its recipient; entity feedback to nobody.
  if (!policy.moderated) {
    if (!link.userId && !link.entityId && link.groupId) {
      await notifyTeamFeedbackAdmins({
        groupId: link.groupId,
        fields: link.template.fields,
        fieldsData,
        isAnonymous,
        senderName,
        feedbackType: link.feedbackType,
        values: valueNames,
      });
    } else {
      await notifyFeedbackRecipient({
        recipientId: link.userId,
        fields: link.template.fields,
        fieldsData,
        isAnonymous,
        senderName,
        feedbackType: link.feedbackType,
        values: valueNames,
      });
    }
  }

  return { success: true };
}
