"use server";

import { auth } from "@/server/auth.server";
import { ensureClientLink } from "@propsto/data/repos";
import { revalidatePath } from "next/cache";
import { createLogger } from "@propsto/logger";

const logger = createLogger("app:links");

// Creates the personal client link, or reuses the one the user already has
export async function createClientLinkAction(): Promise<{ error?: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const result = await ensureClientLink(session.user.id);
  if (!result.success) {
    logger("ensureClientLink failed:", result.error);
    return { error: result.error ?? "Failed to create client link" };
  }

  revalidatePath("/links");
  revalidatePath("/links/client");
  return {};
}
