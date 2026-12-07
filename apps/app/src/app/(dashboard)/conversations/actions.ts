"use server";

import { revalidatePath } from "next/cache";
import {
  acknowledgeConversationStep,
  replyToConversationStep,
} from "@propsto/data/repos";
import { auth } from "@/server/auth.server";

type Result = { success: true } | { success: false; error: string };

// Server action arguments come from the client as-is: only a plain, non-empty
// string may reach the repo's id filter, never an object like { not: "" }
function isId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 64;
}

// The member is always the session user; the repo only lets the subject of the
// step, still a member of an org with conversations on, write to it.
export async function acknowledgeStepAction(stepId: string): Promise<Result> {
  if (!isId(stepId)) return { success: false, error: "Step not found" };
  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Not authenticated" };

  const result = await acknowledgeConversationStep(stepId, session.user.id);
  if (!result.success) {
    return { success: false, error: result.error ?? "Could not mark as read" };
  }
  revalidatePath("/conversations");
  return { success: true };
}

export async function replyToStepAction(
  stepId: string,
  reply: string,
): Promise<Result> {
  if (!isId(stepId)) return { success: false, error: "Step not found" };
  if (typeof reply !== "string") {
    return { success: false, error: "A reply cannot be empty" };
  }
  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Not authenticated" };

  const result = await replyToConversationStep(stepId, session.user.id, reply);
  if (!result.success) {
    return { success: false, error: result.error ?? "Could not save reply" };
  }
  revalidatePath("/conversations");
  return { success: true };
}
