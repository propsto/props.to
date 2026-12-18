import {
  getLedProjects,
  getMembershipByOrgSlug,
  getOrganizationFeedbackSettingsData,
} from "@propsto/data/repos";

/**
 * What a member may read as a lead: the clients and projects they lead, when
 * the org lets leads read feedback to their people. Null for everyone else:
 * not a member, the setting is off, or they lead no client or project. Callers
 * answer null with a 404, which says nothing about which of those it was.
 */
export async function getLeadFeedbackAccess(
  userId: string,
  orgSlug: string,
): Promise<{
  org: { id: string; name: string };
  led: { id: string; name: string }[];
} | null> {
  const membership = await getMembershipByOrgSlug(userId, orgSlug);
  const org = membership.success ? membership.data?.organization : null;
  if (!org) return null;
  const settings = await getOrganizationFeedbackSettingsData(org.id);
  if (
    !settings.success ||
    settings.data?.propsInformReviews !== true ||
    !settings.data.leadsReadProjectFeedback
  ) {
    return null;
  }
  const led = await getLedProjects(org.id, userId);
  return led.success && led.data.length > 0 ? { org, led: led.data } : null;
}
