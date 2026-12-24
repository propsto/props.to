import { mustLoad } from "@/lib/repo-result";
import type { LinkAudience } from "@propsto/data/shared";
import type { User } from "next-auth";
import { canUserMoveOn } from "@propsto/auth/post-auth-check";
import {
  getOrganizationSettings,
  getRecipientProjectStanding,
  getUserOrganizationMembership,
  hasOtherOrgAdmin,
} from "@propsto/data/repos";

export interface FeedbackPolicy {
  signedIn: boolean; // giving feedback takes a props.to account, on every link
  closed: boolean; // a team link of a closed project
  giverIsClient: boolean; // an outsider writing to a client's or project's people or team
  enabled: boolean; // enableOrganizationFeedback
  allowAnonymous: boolean; // allowAnonymousFeedback (always true for personal links)
  membersOnly: boolean; // !allowExternalFeedback
  isMember: boolean;
  moderated: boolean; // held PENDING_MODERATION until an org admin approves
  noModerator: boolean; // a client's outsider writing to the org's only admin
  informsReviews: boolean | null; // the org's review declaration; null = not declared or not shown
  leadsRead: boolean; // with a Yes above: leads of the recipient's clients and projects read props to people
}

// What an org's settings allow on one of its links. Personal links have no
// policy beyond the account every giver needs.
// Defaults mirror the schema: feedback on, anonymous off, external off.
// Entity links are public unless their audience ring is TEAM or COMPANY: see
// the entity branch below.
export async function getFeedbackPolicy(
  link: {
    organizationId: string | null;
    userId: string | null;
    entityId?: string | null;
    groupId?: string | null;
    audience?: LinkAudience | null;
  },
  userId?: string,
): Promise<FeedbackPolicy> {
  const signedIn = Boolean(userId);
  if (!link.organizationId) {
    return {
      signedIn,
      closed: false,
      giverIsClient: false,
      enabled: true,
      allowAnonymous: true,
      membersOnly: false,
      isMember: false,
      moderated: false,
      noModerator: false,
      informsReviews: null,
      leadsRead: false,
    };
  }
  const settings = await getOrganizationSettings(link.organizationId);
  // Throws when the settings can't be read: the defaults below are for an org
  // that never saved any, and would let props skip moderation
  const saved = mustLoad(settings);
  const feedback = saved?.feedbackSettings;
  const members = saved?.defaultUserSettings;
  const membership = userId
    ? await getUserOrganizationMembership({
        userId,
        organizationId: link.organizationId,
      })
    : null;
  const isMember = Boolean(membership?.data);
  const enabled = feedback?.enableOrganizationFeedback ?? true;
  const teamLink = Boolean(link.groupId && !link.userId && !link.entityId);
  // Clients and projects: a closed project's team link takes nothing, and an
  // outsider may write to the people of a client or project that lets them.
  // Members need the lookup only for the team link's closed state.
  const standing =
    !link.entityId && (teamLink || (link.userId && !isMember))
      ? mustLoad(
          await getRecipientProjectStanding(link.organizationId, {
            userId: link.userId,
            groupId: teamLink ? link.groupId : null,
          }),
        )
      : null;
  const projects = {
    signedIn,
    closed: standing?.closed ?? false,
    giverIsClient: signedIn && !isMember && Boolean(standing?.isProject),
    noModerator: false,
  };
  // Entity links (feedback on a product, event, service) and team links (the
  // group is the recipient) take anyone with an account: named or anonymous,
  // whatever the member settings say. Outsiders' submissions always wait for
  // an admin; there is no recipient person to exempt. The exception is an
  // entity link whose audience ring is TEAM or COMPANY: members only.
  if (link.entityId || teamLink) {
    return {
      ...projects,
      enabled,
      allowAnonymous: true,
      membersOnly: Boolean(
        link.entityId &&
          (link.audience === "TEAM" || link.audience === "COMPANY"),
      ),
      isMember,
      moderated: needsModeration(feedback, isMember),
      // The declaration is about props to people and teams, not feedback on a thing
      informsReviews: link.entityId
        ? null
        : (feedback?.propsInformReviews ?? null),
      // Team and entity feedback is never listed for a lead
      leadsRead: false,
    };
  }
  // Nobody moderates feedback about themselves, so with no other OWNER/ADMIN
  // (e.g. a new org's sole owner) holding it would strand it: approve instead
  const held = needsModeration(feedback, isMember);
  const strands =
    held && link.userId
      ? (await hasOtherOrgAdmin(link.organizationId, link.userId)).data ===
        false
      : false;
  const orgExternal = members?.allowExternalFeedback ?? false;
  return {
    ...projects,
    enabled,
    allowAnonymous: feedback?.allowAnonymousFeedback ?? false,
    membersOnly: !(orgExternal || (standing?.allowExternalFeedback ?? false)),
    isMember,
    // The exception: an outsider let in only by a client or project is
    // promised moderation, so with nobody to moderate they are refused
    noModerator: strands && !isMember && !orgExternal,
    moderated: held && !strands,
    informsReviews: feedback?.propsInformReviews ?? null,
    leadsRead: feedback?.leadsReadProjectFeedback ?? false,
  };
}

// External feedback always waits for an admin. Member feedback waits only when
// moderation is on and autoApproveInternalFeedback is off: with moderation on,
// auto-approve is what lets colleagues' props through without an admin.
export function needsModeration(
  settings:
    | {
        enableFeedbackModeration?: boolean | null;
        autoApproveInternalFeedback?: boolean | null;
      }
    | null
    | undefined,
  isMember: boolean,
): boolean {
  if (!isMember) return true;
  if (!(settings?.enableFeedbackModeration ?? true)) return false;
  return !(settings?.autoApproveInternalFeedback ?? true);
}

export const SIGN_IN_REFUSAL = "Sign in to give feedback";

// The giver, once their account is finished. A new account already has a
// session while still on /welcome, with no name yet, and could open a link
// directly: until it passes the check the sign-in page and the dashboard
// apply, it counts as signed out here
export function giverId(user: User | undefined): string | undefined {
  return user && canUserMoveOn(user) ? user.id : undefined;
}

// The reason a submission is refused, or null when it may proceed.
export function feedbackRefusal(
  policy: FeedbackPolicy,
  isAnonymous: boolean,
): string | null {
  if (!policy.enabled) return "Feedback is disabled for this organization";
  if (policy.closed) return "This project is closed and takes no more feedback";
  if (!policy.signedIn) return SIGN_IN_REFUSAL;
  if (policy.membersOnly && !policy.isMember)
    return "Only members of this organization can give feedback here";
  if (policy.noModerator)
    return "This person cannot take outside feedback yet: their organization has no other admin to approve it";
  if (isAnonymous && !policy.allowAnonymous)
    return "Anonymous feedback is not allowed for this organization";
  return null;
}

// The recipient's level expectations are internal: only for a person's own org
// link (not a group or entity link) and only when the viewer is a member of that org
export function showsRecipientLevel(
  link: {
    organizationId: string | null;
    groupId: string | null;
    entityId?: string | null;
  },
  policy: Pick<FeedbackPolicy, "isMember">,
): boolean {
  return (
    Boolean(link.organizationId) &&
    !link.groupId &&
    !link.entityId &&
    policy.isMember
  );
}
