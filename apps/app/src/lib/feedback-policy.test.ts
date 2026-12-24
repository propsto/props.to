import { describe, expect, it, vi } from "vitest";
import {
  getOrganizationSettings,
  getRecipientProjectStanding,
  getUserOrganizationMembership,
  hasOtherOrgAdmin,
} from "@propsto/data/repos";
import {
  SIGN_IN_REFUSAL,
  feedbackRefusal,
  getFeedbackPolicy,
  giverId,
  needsModeration,
  showsRecipientLevel,
} from "./feedback-policy";

vi.mock("@propsto/data/repos", () => ({
  getOrganizationSettings: vi.fn(async () => ({ success: true, data: null })),
  getUserOrganizationMembership: vi.fn(async () => ({
    success: true,
    data: null,
  })),
  getRecipientProjectStanding: vi.fn(async () => ({
    success: true,
    data: null,
  })),
  hasOtherOrgAdmin: vi.fn(),
}));

describe("getFeedbackPolicy moderation fallback", () => {
  const link = { organizationId: "org", userId: "owner" };

  it("holds feedback when another admin can moderate it", async () => {
    vi.mocked(hasOtherOrgAdmin).mockResolvedValue({
      success: true,
      data: true,
    } as never);
    expect((await getFeedbackPolicy(link)).moderated).toBe(true);
  });

  it("approves feedback to an org's only admin instead of stranding it", async () => {
    vi.mocked(hasOtherOrgAdmin).mockResolvedValue({
      success: true,
      data: false,
    } as never);
    expect((await getFeedbackPolicy(link)).moderated).toBe(false);
  });
});

describe("getFeedbackPolicy when a read fails", () => {
  const failed = { success: false, error: "Something went wrong" } as never;

  it("throws instead of falling back to defaults that skip moderation", async () => {
    vi.mocked(getOrganizationSettings).mockResolvedValueOnce(failed);
    await expect(
      getFeedbackPolicy({ organizationId: "org", userId: "owner" }, "member"),
    ).rejects.toThrow();
  });

  it("throws instead of treating a closed project as open", async () => {
    vi.mocked(getRecipientProjectStanding).mockResolvedValueOnce(failed);
    await expect(
      getFeedbackPolicy(
        { organizationId: "org", userId: null, groupId: "g" },
        "member",
      ),
    ).rejects.toThrow();
  });
});

describe("needsModeration", () => {
  it("auto-approves members by default (moderation and auto-approve on)", () => {
    expect(needsModeration(undefined, true)).toBe(false);
    expect(
      needsModeration(
        { enableFeedbackModeration: true, autoApproveInternalFeedback: true },
        true,
      ),
    ).toBe(false);
  });

  it("holds members when moderation is on and auto-approve is off", () => {
    expect(
      needsModeration(
        { enableFeedbackModeration: true, autoApproveInternalFeedback: false },
        true,
      ),
    ).toBe(true);
  });

  it("publishes members when moderation is off", () => {
    expect(
      needsModeration(
        { enableFeedbackModeration: false, autoApproveInternalFeedback: false },
        true,
      ),
    ).toBe(false);
  });

  it("always keeps external feedback pending", () => {
    expect(needsModeration(undefined, false)).toBe(true);
    expect(
      needsModeration(
        { enableFeedbackModeration: false, autoApproveInternalFeedback: true },
        false,
      ),
    ).toBe(true);
  });
});

describe("showsRecipientLevel", () => {
  const orgLink = { organizationId: "org", groupId: null };

  it("shows the level to a member on a person's org link", () => {
    expect(showsRecipientLevel(orgLink, { isMember: true })).toBe(true);
  });

  it("hides it from outsiders, even when the org takes external feedback", () => {
    expect(showsRecipientLevel(orgLink, { isMember: false })).toBe(false);
  });

  it("hides it on group links and personal links", () => {
    expect(
      showsRecipientLevel(
        { organizationId: "org", groupId: "g" },
        { isMember: true },
      ),
    ).toBe(false);
    expect(
      showsRecipientLevel(
        { organizationId: null, groupId: null },
        { isMember: true },
      ),
    ).toBe(false);
  });

  it("hides it on entity links: there is no person", () => {
    expect(
      showsRecipientLevel(
        { organizationId: "org", groupId: null, entityId: "e" },
        { isMember: true },
      ),
    ).toBe(false);
  });
});

describe("entity link policy", () => {
  const entityLink = { organizationId: "org", userId: null, entityId: "e" };
  // The strictest member settings: members only, no anonymous
  const strict = {
    success: true,
    data: {
      feedbackSettings: { allowAnonymousFeedback: false },
      defaultUserSettings: { allowExternalFeedback: false },
    },
  } as never;
  const member = { success: true, data: { role: "MEMBER" } } as never;

  it("takes anyone with an account, named or anonymous, whatever the member settings", async () => {
    vi.mocked(getOrganizationSettings).mockResolvedValueOnce(strict);
    const policy = await getFeedbackPolicy(entityLink, "visitor");
    expect(feedbackRefusal(policy, true)).toBeNull();
    expect(feedbackRefusal(policy, false)).toBeNull();
  });

  it("refuses the signed-out, anonymous included", async () => {
    const policy = await getFeedbackPolicy(entityLink);
    expect(feedbackRefusal(policy, true)).toBe(SIGN_IN_REFUSAL);
    expect(feedbackRefusal(policy, false)).toBe(SIGN_IN_REFUSAL);
  });

  it("holds every outsider's submission for moderation", async () => {
    vi.mocked(getOrganizationSettings).mockResolvedValueOnce({
      success: true,
      data: {
        feedbackSettings: { enableFeedbackModeration: false },
      },
    } as never);
    expect((await getFeedbackPolicy(entityLink, "visitor")).moderated).toBe(
      true,
    );
  });

  it("lets members through as on other links, with no recipient check", async () => {
    vi.mocked(hasOtherOrgAdmin).mockClear();
    vi.mocked(getUserOrganizationMembership).mockResolvedValueOnce(member);
    const policy = await getFeedbackPolicy(entityLink, "mike");
    expect(policy.moderated).toBe(false);
    expect(hasOtherOrgAdmin).not.toHaveBeenCalled();
  });

  it("still honours the org switching feedback off", async () => {
    vi.mocked(getOrganizationSettings).mockResolvedValueOnce({
      success: true,
      data: { feedbackSettings: { enableOrganizationFeedback: false } },
    } as never);
    expect(feedbackRefusal(await getFeedbackPolicy(entityLink), true)).toBe(
      "Feedback is disabled for this organization",
    );
  });

  it("keeps a COMPANY or TEAM ring link to signed-in members", async () => {
    for (const audience of ["COMPANY", "TEAM"] as const) {
      const ringLink = { ...entityLink, audience };
      const outsider = await getFeedbackPolicy(ringLink, "visitor");
      expect(outsider.membersOnly).toBe(true);
      expect(feedbackRefusal(outsider, false)).toBe(
        "Only members of this organization can give feedback here",
      );
      vi.mocked(getUserOrganizationMembership).mockResolvedValueOnce(member);
      expect(
        feedbackRefusal(await getFeedbackPolicy(ringLink, "john"), false),
      ).toBeNull();
    }
  });

  it("leaves PUBLIC, INVITED and unset ring links open to anyone", async () => {
    for (const audience of ["PUBLIC", "INVITED", null, undefined] as const) {
      const policy = await getFeedbackPolicy(
        { ...entityLink, audience },
        "visitor",
      );
      expect(policy.membersOnly).toBe(false);
      expect(feedbackRefusal(policy, true)).toBeNull();
    }
  });
});

describe("feedbackRefusal on other links is unchanged", () => {
  it("keeps member links members-only and named by default", async () => {
    vi.mocked(hasOtherOrgAdmin).mockResolvedValue({
      success: true,
      data: true,
    } as never);
    const policy = await getFeedbackPolicy(
      { organizationId: "org", userId: "john" },
      "visitor",
    );
    expect(feedbackRefusal(policy, false)).toBe(
      "Only members of this organization can give feedback here",
    );
    expect(feedbackRefusal({ ...policy, isMember: true }, true)).toBe(
      "Anonymous feedback is not allowed for this organization",
    );
  });

  it("leaves personal links open to anyone with an account", async () => {
    const link = { organizationId: null, userId: "john" };
    expect(feedbackRefusal(await getFeedbackPolicy(link), true)).toBe(
      SIGN_IN_REFUSAL,
    );
    const policy = await getFeedbackPolicy(link, "visitor");
    expect(feedbackRefusal(policy, true)).toBeNull();
  });
});

describe("review declaration", () => {
  it("is null for personal and entity links and when not declared", async () => {
    expect(
      (await getFeedbackPolicy({ organizationId: null, userId: "john" }))
        .informsReviews,
    ).toBeNull();
    vi.mocked(getOrganizationSettings).mockResolvedValueOnce({
      success: true,
      data: { feedbackSettings: { propsInformReviews: true } },
    } as never);
    expect(
      (
        await getFeedbackPolicy({
          organizationId: "org",
          userId: null,
          entityId: "e",
        })
      ).informsReviews,
    ).toBeNull();
    vi.mocked(hasOtherOrgAdmin).mockResolvedValue({
      success: true,
      data: true,
    } as never);
    expect(
      (await getFeedbackPolicy({ organizationId: "org", userId: "john" }))
        .informsReviews,
    ).toBeNull();
  });

  it("carries the org's declaration on person and team links", async () => {
    vi.mocked(hasOtherOrgAdmin).mockResolvedValue({
      success: true,
      data: true,
    } as never);
    vi.mocked(getOrganizationSettings).mockResolvedValueOnce({
      success: true,
      data: { feedbackSettings: { propsInformReviews: false } },
    } as never);
    expect(
      (await getFeedbackPolicy({ organizationId: "org", userId: "john" }))
        .informsReviews,
    ).toBe(false);
    vi.mocked(getOrganizationSettings).mockResolvedValueOnce({
      success: true,
      data: { feedbackSettings: { propsInformReviews: true } },
    } as never);
    expect(
      (
        await getFeedbackPolicy({
          organizationId: "org",
          userId: null,
          groupId: "g",
        })
      ).informsReviews,
    ).toBe(true);
  });
});

describe("clients and projects", () => {
  const personLink = { organizationId: "org", userId: "john" };
  const teamLink = { organizationId: "org", userId: null, groupId: "g" };
  const standing = (data: {
    isProject?: boolean;
    closed?: boolean;
    allowExternalFeedback?: boolean;
  }): never =>
    ({
      success: true,
      data: {
        isProject: false,
        closed: false,
        allowExternalFeedback: false,
        ...data,
      },
    }) as never;

  it("lets a signed-in outsider write to the people of a client that allows it, held for an admin, as a client", async () => {
    vi.mocked(hasOtherOrgAdmin).mockResolvedValue({
      success: true,
      data: true,
    } as never);
    vi.mocked(getRecipientProjectStanding).mockResolvedValueOnce(
      standing({ isProject: true, allowExternalFeedback: true }),
    );
    const policy = await getFeedbackPolicy(personLink, "client");
    expect(feedbackRefusal(policy, false)).toBeNull();
    expect(policy.moderated).toBe(true);
    expect(policy.giverIsClient).toBe(true);
  });

  it("refuses a client's outsider writing to the org's only admin instead of approving it unmoderated", async () => {
    vi.mocked(hasOtherOrgAdmin).mockResolvedValue({
      success: true,
      data: false,
    } as never);
    vi.mocked(getRecipientProjectStanding).mockResolvedValueOnce(
      standing({ isProject: true, allowExternalFeedback: true }),
    );
    const policy = await getFeedbackPolicy(personLink, "client");
    expect(feedbackRefusal(policy, false)).toMatch(/no other admin/);
    expect(policy.moderated).toBe(false);

    // Org-wide outside feedback keeps the sole-admin fallback: approved
    vi.mocked(getOrganizationSettings).mockResolvedValueOnce({
      success: true,
      data: { defaultUserSettings: { allowExternalFeedback: true } },
    } as never);
    vi.mocked(getRecipientProjectStanding).mockResolvedValueOnce(
      standing({ isProject: true, allowExternalFeedback: true }),
    );
    const open = await getFeedbackPolicy(personLink, "client");
    expect(feedbackRefusal(open, false)).toBeNull();
    expect(open.moderated).toBe(false);
  });

  it("keeps outsiders out of a client that does not allow it, and never asks for members", async () => {
    vi.mocked(hasOtherOrgAdmin).mockResolvedValue({
      success: true,
      data: true,
    } as never);
    vi.mocked(getRecipientProjectStanding).mockResolvedValueOnce(
      standing({ isProject: true }),
    );
    expect(
      feedbackRefusal(await getFeedbackPolicy(personLink, "client"), false),
    ).toBe("Only members of this organization can give feedback here");

    vi.mocked(getRecipientProjectStanding).mockClear();
    vi.mocked(getUserOrganizationMembership).mockResolvedValueOnce({
      success: true,
      data: { role: "MEMBER" },
    } as never);
    const member = await getFeedbackPolicy(personLink, "jane");
    expect(member.giverIsClient).toBe(false);
    expect(getRecipientProjectStanding).not.toHaveBeenCalled();
  });

  it("refuses a closed project's team link, members included", async () => {
    vi.mocked(getRecipientProjectStanding).mockResolvedValueOnce(
      standing({ closed: true }),
    );
    vi.mocked(getUserOrganizationMembership).mockResolvedValueOnce({
      success: true,
      data: { role: "MEMBER" },
    } as never);
    expect(
      feedbackRefusal(await getFeedbackPolicy(teamLink, "jane"), false),
    ).toBe("This project is closed and takes no more feedback");
  });
});

describe("giverId", () => {
  const finished = {
    id: "u1",
    firstName: "Ada",
    lastName: "Lovelace",
    dateOfBirth: new Date("1990-01-01"),
    username: "ada",
    onboardingCompletedAt: new Date("2026-01-01"),
  };

  it("counts a signed-in account with no name yet as signed out", async () => {
    expect(giverId(finished as never)).toBe("u1");
    const fresh = { id: "u2", username: "user-".padEnd(41, "0") };
    expect(giverId(fresh as never)).toBeUndefined();
    expect(giverId(undefined)).toBeUndefined();
    // The gate then refuses them like anyone signed out
    const policy = await getFeedbackPolicy(
      { organizationId: null, userId: "owner" },
      giverId(fresh as never),
    );
    expect(feedbackRefusal(policy, false)).toBe(SIGN_IN_REFUSAL);
  });
});
