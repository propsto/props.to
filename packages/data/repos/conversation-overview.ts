import { createLogger } from "@propsto/logger";
import { db } from "../db";
import { summarizeConversations } from "../utils/conversation-overview";
import { handleError } from "../utils/error-handling";
import { handleSuccess } from "../utils/success-handling";

const logger = createLogger("data");

function leadName(user: {
  firstName: string | null;
  lastName: string | null;
  email: string;
}): string {
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ");
  return name || user.email;
}

/**
 * How an organization's conversations spread across leads and groups, for
 * the admin overview. Counts only: the subject is never loaded beyond their
 * groups in this organization.
 */
export async function getConversationOverview(organizationId: string) {
  try {
    logger("getConversationOverview", { organizationId });

    const conversations = await db.conversation.findMany({
      where: { organizationId },
      select: {
        status: true,
        openedBy: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        steps: { select: { stage: true } },
        subject: {
          select: {
            groups: {
              where: { organizationId },
              select: { id: true, name: true },
            },
          },
        },
      },
    });

    return handleSuccess(
      summarizeConversations(
        conversations.map(c => ({
          status: c.status,
          openedBy: c.openedBy
            ? { id: c.openedBy.id, name: leadName(c.openedBy) }
            : null,
          groups: c.subject.groups,
          stages: c.steps.map(s => s.stage),
        })),
      ),
    );
  } catch (e) {
    return handleError(e);
  }
}
