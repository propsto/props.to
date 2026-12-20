"use server";

import { isId } from "@/lib/is-id";
import { auth } from "@/server/auth.server";
import {
  activateFeedbackLink,
  deactivateFeedbackLink,
  deleteFeedbackLink,
  getFeedbackLink,
  getUserOrganizationMembership,
} from "@propsto/data/repos";
import { revalidatePath } from "next/cache";

type LinkActionResult = { success: true } | { success: false; error: string };

// Owner-only: the link id comes from the client, so it is only trusted after
// checking the link belongs to the session user. An org link also needs the
// owner to still be a member: a removed member cannot touch the org's links.
async function withOwnedLink(
  linkId: string,
  mutate: (id: string, userId: string) => Promise<{ success: boolean }>,
): Promise<LinkActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }
  if (!isId(linkId)) return { success: false, error: "Link not found" };
  const link = await getFeedbackLink(linkId);
  if (
    !link.success ||
    link.data?.userId !== session.user.id ||
    link.data.isManaged
  ) {
    return { success: false, error: "Link not found" };
  }
  if (link.data.organizationId) {
    const membership = await getUserOrganizationMembership({
      userId: session.user.id,
      organizationId: link.data.organizationId,
    });
    if (!membership.data) return { success: false, error: "Link not found" };
  }
  // The repo also matches on the owner, so the write never touches a link
  // that is not the session user's
  const result = await mutate(link.data.id, session.user.id);
  if (!result.success) {
    return { success: false, error: "Failed to update link" };
  }
  revalidatePath("/links");
  return { success: true };
}

export async function pauseLinkAction(
  linkId: string,
): Promise<LinkActionResult> {
  return withOwnedLink(linkId, deactivateFeedbackLink);
}

export async function resumeLinkAction(
  linkId: string,
): Promise<LinkActionResult> {
  // A removed member's org links were paused on removal; withOwnedLink's
  // membership check keeps them paused
  return withOwnedLink(linkId, activateFeedbackLink);
}

// Hard delete: received feedback is kept (Feedback.linkId is SetNull) and the
// public URL 404s because the slug no longer resolves.
export async function deleteLinkAction(
  linkId: string,
): Promise<LinkActionResult> {
  return withOwnedLink(linkId, deleteFeedbackLink);
}
