"use server";

import { auth } from "@/server/auth.server";
import { createAdviceLink } from "@propsto/data/repos";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cleanLinkInput } from "@/lib/link-input";
import { createLogger } from "@propsto/logger";

const logger = createLogger("app:links");

const MAX_ADVICE_TOPIC = 80;

// A personal, hidden advice link; the card's "Copy Link" on /links is the
// share step, so success redirects there
export async function createAdviceLinkAction(
  topic: string,
): Promise<{ error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const trimmed = topic.trim();
  if (!trimmed) return { error: "Tell us what you want advice on" };
  if (trimmed.length > MAX_ADVICE_TOPIC) {
    return { error: `Keep it to ${MAX_ADVICE_TOPIC} characters or fewer` };
  }
  const cleaned = cleanLinkInput({ name: `Advice on ${trimmed}` });
  if (!cleaned.success) return { error: cleaned.error };

  const result = await createAdviceLink(session.user.id, trimmed);
  if (!result.success) {
    logger("createAdviceLink failed:", result.error);
    return { error: result.error ?? "Failed to create advice link" };
  }

  revalidatePath("/links");
  redirect("/links");
}
