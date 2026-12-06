import {
  FeedbackReceivedEmail,
  FeedbackResponseEmail,
  feedbackResponseSubject,
  type FeedbackResponseKind,
} from "../templates";
import type { Email, HandleEmailEvent } from "../types";
import { handleError } from "../utils/error-handling";
import { handleSuccess } from "../utils/success-handling";
import { send } from ".";

export type { FeedbackResponseKind };

interface SendFeedbackReceivedEmailParams {
  recipientName: string;
  feedbackPreview?: string;
  senderName?: string;
  isAnonymous: boolean;
  feedbackType: string;
  values?: string[];
  dashboardUrl: string;
}

export async function sendFeedbackReceivedEmail(
  email: Email,
  params: SendFeedbackReceivedEmailParams,
): Promise<HandleEmailEvent> {
  try {
    const sent = await send(
      email,
      params.isAnonymous
        ? "You received anonymous feedback"
        : `${params.senderName ?? "Someone"} sent you feedback`,
      FeedbackReceivedEmail,
      params,
    );
    return handleSuccess(sent);
  } catch (e) {
    return handleError(e);
  }
}

interface SendFeedbackResponseEmailParams {
  recipientName: string;
  response: FeedbackResponseKind;
  feedbackUrl: string;
}

// To the giver: the recipient answered their props
export async function sendFeedbackResponseEmail(
  email: Email,
  params: SendFeedbackResponseEmailParams,
): Promise<HandleEmailEvent> {
  try {
    const sent = await send(
      email,
      feedbackResponseSubject(params.recipientName, params.response),
      FeedbackResponseEmail,
      params,
    );
    return handleSuccess(sent);
  } catch (e) {
    return handleError(e);
  }
}
