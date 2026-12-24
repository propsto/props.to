"use server";

import { isId, isIdList, isOptionalId } from "@/lib/is-id";
import { revalidatePath } from "next/cache";
import {
  withOrgAdmin,
  ok,
  fail,
  type ActionResult,
} from "@/server/with-org-admin";
import {
  createGroup,
  getGroup,
  updateGroup,
  deleteGroup,
  addGroupMembers,
  removeGroupMembers,
  addGroupAdmin,
  removeGroupAdmin,
  getOrganizationMembers,
  createGroupFeedbackLink,
} from "@propsto/data/repos";

export async function createGroupAction(
  orgSlug: string,
  data: {
    name: string;
    slug?: string;
    description?: string;
    visibility?: "PUBLIC" | "PRIVATE" | "ORGANIZATION";
    isProject?: boolean;
    allowExternalFeedback?: boolean;
    parentGroupId?: string;
  },
): Promise<ActionResult> {
  return withOrgAdmin(orgSlug, async ({ org }) => {
    if (!isOptionalId(data.parentGroupId)) {
      return fail("Parent group not found");
    }
    // Explicit payload: extra client fields (memberUserIds, adminUserIds, organizationId) never reach the repo
    const result = await createGroup({
      organizationId: org.id,
      name: data.name,
      slug: data.slug,
      description: data.description,
      visibility: data.visibility,
      isProject: data.isProject,
      allowExternalFeedback: data.allowExternalFeedback,
      parentGroupId: data.parentGroupId,
    });
    if (!result.success) return fail(result.error, "Failed to create group");

    revalidatePath(`/org/${orgSlug}/admin/groups`);
    return ok();
  });
}

export async function updateGroupAction(
  orgSlug: string,
  id: string,
  data: {
    name?: string;
    description?: string;
    visibility?: "PUBLIC" | "PRIVATE" | "ORGANIZATION";
    isProject?: boolean;
    allowExternalFeedback?: boolean;
    closed?: boolean;
    parentGroupId?: string | null;
  },
): Promise<ActionResult> {
  return withOrgAdmin(orgSlug, async ({ org }) => {
    if (!isId(id)) return fail("Group not found");
    if (!isOptionalId(data.parentGroupId)) {
      return fail("Parent group not found");
    }
    // Scoped to the org: a group or parent id from another org is not found
    const result = await updateGroup(id, org.id, {
      name: data.name,
      description: data.description,
      visibility: data.visibility,
      isProject: data.isProject,
      allowExternalFeedback: data.allowExternalFeedback,
      // Closing keeps the page and its history; it only stops new team feedback
      closedAt:
        data.closed === undefined ? undefined : data.closed ? new Date() : null,
      parentGroupId: data.parentGroupId,
    });
    if (!result.success) return fail(result.error, "Failed to update group");

    revalidatePath(`/org/${orgSlug}/admin/groups`);
    return ok();
  });
}

export async function deleteGroupAction(
  orgSlug: string,
  id: string,
): Promise<ActionResult> {
  return withOrgAdmin(orgSlug, async ({ org }) => {
    if (!isId(id)) return fail("Group not found");
    const result = await deleteGroup(id, org.id);
    if (!result.success) return fail(result.error, "Failed to delete group");

    revalidatePath(`/org/${orgSlug}/admin/groups`);
    return ok();
  });
}

// Create a team feedback link: the group is the recipient, so submissions go
// to the team's page and its leads, never to a member's personal record.
export async function createTeamLinkAction(
  orgSlug: string,
  groupId: string,
): Promise<ActionResult<{ path: string }>> {
  return withOrgAdmin(orgSlug, async ({ org }) => {
    if (!isId(groupId)) return fail("Group not found");
    const group = await getGroup(groupId, org.id);
    if (!group.success || !group.data) return fail("Group not found");

    const result = await createGroupFeedbackLink({
      groupId,
      organizationId: org.id,
      name: `Feedback for ${group.data.name}`,
    });
    if (!result.success) {
      return fail(result.error, "Failed to create team link");
    }

    revalidatePath(`/org/${orgSlug}/admin/groups`);
    return ok({
      path: `/${orgSlug}/${group.data.slug.slug}/${result.data.slug}`,
    });
  });
}

export async function updateGroupMembersAction(
  orgSlug: string,
  groupId: string,
  data: {
    addUserIds?: string[];
    removeUserIds?: string[];
    addLeadIds?: string[];
    removeLeadIds?: string[];
  },
): Promise<ActionResult> {
  return withOrgAdmin(orgSlug, async ({ org }) => {
    if (!isId(groupId)) return fail("Group not found");
    const {
      addUserIds: addUsers = [],
      removeUserIds = [],
      addLeadIds: addLeads = [],
      removeLeadIds = [],
    } = data;
    if (
      !isIdList(addUsers) ||
      !isIdList(removeUserIds) ||
      !isIdList(addLeads) ||
      !isIdList(removeLeadIds)
    ) {
      return fail("Invalid member list");
    }
    const orgId = org.id;

    // Refuse a group id from another org before changing anything
    const group = await getGroup(groupId, orgId);
    if (!group.success || !group.data) return fail("Group not found");

    // Only org members can be placed in an org's group
    const members = await getOrganizationMembers(orgId);
    if (!members.success) return fail("Could not load the members");
    const memberIds = new Set(members.data.map(m => m.userId));
    const addUserIds = addUsers.filter(id => memberIds.has(id));
    // A lead must stay a member: removed members can't be made leads in the same save
    const addLeadIds = addLeads.filter(
      id => memberIds.has(id) && !removeUserIds.includes(id),
    );

    if (removeUserIds.length > 0) {
      const removeResult = await removeGroupMembers(
        groupId,
        orgId,
        removeUserIds,
      );
      if (!removeResult.success) {
        return fail(removeResult.error, "Failed to remove members");
      }
    }

    if (addUserIds.length > 0) {
      const addResult = await addGroupMembers(groupId, orgId, addUserIds);
      if (!addResult.success) {
        return fail(addResult.error, "Failed to add members");
      }
    }

    for (const userId of removeLeadIds) {
      const result = await removeGroupAdmin(groupId, orgId, userId);
      if (!result.success) return fail(result.error, "Failed to remove lead");
    }

    for (const userId of addLeadIds) {
      const result = await addGroupAdmin(groupId, orgId, userId);
      if (!result.success) return fail(result.error, "Failed to add lead");
    }

    revalidatePath(`/org/${orgSlug}/admin/groups`);
    return ok();
  });
}
