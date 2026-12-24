"use server";

import { revalidatePath } from "next/cache";
import type { RecipientResponse } from "@propsto/data/shared";
import { auth } from "@/server/auth.server";
import { setRecipientResponse } from "@propsto/data/repos";
import { notifyFeedbackGiver } from "@/lib/feedback-email";

const RESPONSES: readonly string[] = [
  "THANKS",
  "TELL_ME_MORE",
  "ACTING_ON_IT",
] satisfies RecipientResponse[];

type ResponseActionResult =
  | { success: true }
  | { success: false; error: string };

// The recipient's one-tap answer to an approved prop. The repo update only
// matches an approved item addressed to the session user, so a sender or a
// stranger changes nothing. The giver is emailed on the first answer only.
export async function respondToFeedbackAction(
  feedbackId: string,
  response: RecipientResponse,
): Promise<ResponseActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }
  // The response comes from the client: anything else changes nothing
  if (!RESPONSES.includes(response)) {
    return { success: false, error: "Invalid response" };
  }
  if (!/^\d{1,18}$/.test(feedbackId)) {
    return { success: false, error: "Feedback not found" };
  }
  const id = BigInt(feedbackId);

  const result = await setRecipientResponse(id, session.user.id, response);
  if (!result.success) {
    return { success: false, error: "Feedback not found" };
  }
  if (result.data.first) {
    await notifyFeedbackGiver({ feedbackId: id, response });
  }

  revalidatePath(`/feedback/${feedbackId}`);
  return { success: true };
}
