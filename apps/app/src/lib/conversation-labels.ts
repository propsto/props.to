import type { ConversationKind, ConversationStatus } from "@prisma/client";

// The escalation path is defined once, in @propsto/data
export { STAGES, STAGE_LABELS } from "@propsto/data/utils/conversation-stages";

export const STATUS_LABELS: Record<ConversationStatus, string> = {
  OPEN: "Open",
  RESOLVED: "Resolved: back in good standing",
  CLOSED: "Closed",
};

export const KIND_LABELS: Record<ConversationKind, string> = {
  PERFORMANCE: "Skill or performance",
  CONDUCT: "Conduct",
};

export function personName(user: {
  firstName: string | null;
  lastName: string | null;
  email: string;
}): string {
  return `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email;
}

// A step's current-until line, shared by the lead and the member views.
// Dates are UTC midnight of the picked day, so they format in UTC.
export function currentUntilText(currentUntil: Date, now: Date): string {
  const day = currentUntil.toLocaleDateString(undefined, { timeZone: "UTC" });
  return currentUntil > now
    ? `Current until: ${day}`
    : `No longer current since ${day}`;
}
