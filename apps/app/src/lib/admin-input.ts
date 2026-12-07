export const MAX_INVITE_EMAILS = 50;
export const MAX_INVITE_MESSAGE = 1000;

// One invite call sends one email per address, so the batch and the personal
// message are capped before anything is created or sent
export function inviteBatchError(
  emails: unknown,
  message: unknown,
): string | null {
  if (!Array.isArray(emails) || emails.some(e => typeof e !== "string")) {
    return "Invalid email list";
  }
  const count = (emails as string[]).filter(e => e.trim()).length;
  if (count > MAX_INVITE_EMAILS) {
    return `You can invite at most ${MAX_INVITE_EMAILS} people at once`;
  }
  if (message !== undefined && typeof message !== "string") {
    return "Invalid message";
  }
  if (typeof message === "string" && message.length > MAX_INVITE_MESSAGE) {
    return `The message must be ${MAX_INVITE_MESSAGE} characters or fewer`;
  }
  return null;
}

export type ModerationDecision = "approve" | "reject";

export function isModerationDecision(
  decision: unknown,
): decision is ModerationDecision {
  return decision === "approve" || decision === "reject";
}

// The three questions a moderator answers before deciding. They prompt the
// decision; an unticked box does not block approval.
export const MODERATION_CHECKS = [
  { key: "specific", label: "Names a specific thing the person did" },
  {
    key: "aboutWork",
    label: "Is about the work, not only the person's personality",
  },
  { key: "outcome", label: "Says what it changed or led to" },
] as const;

export type ModerationCheckKey = (typeof MODERATION_CHECKS)[number]["key"];
export type ModerationChecks = Record<ModerationCheckKey, boolean>;

export const MAX_REJECT_REASON = 500;

// A review carries all three answers; returning feedback to the giver also
// needs a reason they can act on
export function moderationReviewError(
  review: unknown,
  decision: ModerationDecision,
): string | null {
  if (typeof review !== "object" || review === null) return "Invalid review";
  const { checks, reason } = review as { checks?: unknown; reason?: unknown };
  if (
    typeof checks !== "object" ||
    checks === null ||
    MODERATION_CHECKS.some(
      ({ key }) =>
        typeof (checks as Record<string, unknown>)[key] !== "boolean",
    )
  ) {
    return "Invalid checklist";
  }
  if (reason !== undefined && typeof reason !== "string") {
    return "Invalid reason";
  }
  if (decision === "reject") {
    const trimmed = typeof reason === "string" ? reason.trim() : "";
    if (!trimmed) return "Give a reason so the giver knows what to change";
    if (trimmed.length > MAX_REJECT_REASON) {
      return `The reason must be ${MAX_REJECT_REASON} characters or fewer`;
    }
  }
  return null;
}
