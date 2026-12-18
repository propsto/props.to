import {
  getFeedback,
  getGroupAdminRecipients,
  getUser,
} from "@propsto/data/repos";
import {
  sendFeedbackReceivedEmail,
  sendFeedbackResponseEmail,
  type FeedbackResponseKind,
} from "@propsto/email";
import { deliveryEmail } from "@propsto/data/utils/domain-membership";
import { constServer } from "@propsto/constants/server";
import { createLogger } from "@propsto/logger";

const logger = createLogger("app:feedback");

// Tells the recipient they have feedback. Sent when feedback becomes visible to
// them: on submit for unmoderated feedback, on approval for moderated feedback.
// Never throws; a failed send must not fail the submission or the approval.
// Entity feedback has no recipient (null): nobody gets a "you got feedback" email.
export async function notifyFeedbackRecipient(input: {
  recipientId: string | null;
  fields: { id: string; type: string }[];
  fieldsData: Record<string, unknown>;
  isAnonymous: boolean;
  senderName?: string | null;
  feedbackType: string;
  values?: string[]; // Names of the org values the feedback is tagged with
}): Promise<void> {
  if (!input.recipientId) return;
  try {
    const userResult = await getUser({ id: input.recipientId });
    if (!userResult.success || !userResult.data?.email) return;
    const recipientName =
      userResult.data.firstName ?? userResult.data.email.split("@")[0];
    // Preview: the first long-text answer, else the first text answer, else the generic body
    const textAnswer = (type: string): string | undefined =>
      input.fields
        .filter(f => f.type === type)
        .map(f => input.fieldsData[f.id])
        .find((v): v is string => typeof v === "string");
    const feedbackPreview = textAnswer("TEXTAREA") ?? textAnswer("TEXT");

    // Someone who left their company is reached at their personal email
    await sendFeedbackReceivedEmail(deliveryEmail(userResult.data), {
      recipientName,
      feedbackPreview: input.isAnonymous ? undefined : feedbackPreview,
      senderName: input.isAnonymous
        ? undefined
        : (input.senderName ?? undefined),
      isAnonymous: input.isAnonymous,
      feedbackType: input.feedbackType.replace(/_/g, " "),
      values: input.values,
      // Advice is listed apart from props
      dashboardUrl: `${constServer.PROPSTO_APP_URL}/feedback${
        input.feedbackType === "ADVICE" ? "?type=advice" : ""
      }`,
    });
  } catch (emailError) {
    logger("Failed to send feedback notification email:", emailError);
  }
}

// Tells a team's leads (group admins) their team received feedback. Same
// timing as notifyFeedbackRecipient: on submit when unmoderated, on approval
// when moderated. Never throws; a failed send must not fail either.
export async function notifyTeamFeedbackAdmins(input: {
  groupId: string;
  fields: { id: string; type: string }[];
  fieldsData: Record<string, unknown>;
  isAnonymous: boolean;
  senderName?: string | null;
  feedbackType: string;
  values?: string[];
}): Promise<void> {
  try {
    const result = await getGroupAdminRecipients(input.groupId);
    if (!result.success || !result.data) return;
    const { groupName, groupPath, admins } = result.data;
    const textAnswer = (type: string): string | undefined =>
      input.fields
        .filter(f => f.type === type)
        .map(f => input.fieldsData[f.id])
        .find((v): v is string => typeof v === "string");
    const feedbackPreview = textAnswer("TEXTAREA") ?? textAnswer("TEXT");

    for (const admin of admins) {
      if (!admin.email) continue;
      await sendFeedbackReceivedEmail(admin.email, {
        recipientName: admin.firstName ?? admin.email.split("@")[0],
        feedbackPreview: input.isAnonymous ? undefined : feedbackPreview,
        senderName: input.isAnonymous
          ? undefined
          : (input.senderName ?? undefined),
        isAnonymous: input.isAnonymous,
        // Reads as "… sent you team Marketing feedback"
        feedbackType: `team ${groupName}`,
        values: input.values,
        // Team feedback is read on the group's page, not the lead's own list
        dashboardUrl: `${constServer.PROPSTO_APP_URL}${groupPath}`,
      });
    }
  } catch (emailError) {
    logger("Failed to send team feedback notification email:", emailError);
  }
}

// Tells the giver the recipient answered their props (thanks, tell me more,
// acting on it). Only givers with an account: an email typed on the form was
// not collected for this. Anonymous feedback never reveals who answered whom.
// Never throws; a failed send must not fail the response.
export async function notifyFeedbackGiver(input: {
  feedbackId: bigint;
  response: FeedbackResponseKind;
}): Promise<void> {
  try {
    const result = await getFeedback(input.feedbackId);
    const feedback = result.data;
    if (!result.success || !feedback) return;
    if (!feedback.submitterId || feedback.visibility === "ANONYMOUS") return;
    // Loaded apart: a prop's own giver fields never carry a personal email
    const giver = await getUser({ id: feedback.submitterId });
    if (!giver.success || !giver.data?.email) return;

    await sendFeedbackResponseEmail(deliveryEmail(giver.data), {
      recipientName: feedback.user?.firstName || "Someone",
      response: input.response,
      feedbackUrl: `${constServer.PROPSTO_APP_URL}/feedback/${feedback.id.toString()}`,
    });
  } catch (emailError) {
    logger("Failed to send feedback response email:", emailError);
  }
}
