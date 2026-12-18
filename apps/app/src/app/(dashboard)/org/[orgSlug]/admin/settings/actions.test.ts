import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  updateFeedbackSettingsAction,
  updateMemberSettings,
  updateMembershipSettings,
} from "./actions";

const repos = vi.hoisted(() => ({
  createAuditLog: vi.fn(),
  upsertOrganizationDefaultSettings: vi.fn(),
  upsertOrganizationFeedbackSettings: vi.fn(),
  updateOrganizationSettingsSwitches: vi.fn(),
  verifyOrgAdminAccess: vi.fn(),
  auditHelpers: { logSettingsUpdate: vi.fn() },
}));
const auth = vi.hoisted(() => vi.fn());

vi.mock("@propsto/data/repos", () => repos);
vi.mock("@/server/auth.server", () => ({ auth }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@propsto/logger", () => ({ createLogger: () => () => undefined }));

const org = {
  id: "org_1",
  name: "Acme",
  defaultUserSettings: null,
  organizationSettings: null,
  feedbackSettings: null,
};

const memberInput = {
  orgSlug: "acme",
  allowExternalFeedback: true,
};

const feedbackInput = {
  allowAnonymousFeedback: true,
  enableFeedbackModeration: false,
  autoApproveInternalFeedback: true,
  allowMemberFormCreation: false,
  propsInformReviews: "undeclared" as const,
  leadsReadProjectFeedback: false,
};

const saveFailed = {
  success: false,
  data: undefined,
  error: "Record not found",
};

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ user: { id: "user_1" } });
  repos.verifyOrgAdminAccess.mockResolvedValue({
    success: true,
    data: { role: "ADMIN", organization: org },
  });
});

describe("settings actions", () => {
  it("member settings: a failed upsert returns the error and writes no audit row", async () => {
    repos.upsertOrganizationDefaultSettings.mockResolvedValue(saveFailed);

    const result = await updateMemberSettings(memberInput);

    expect(result).toEqual({ success: false, error: "Record not found" });
    expect(repos.auditHelpers.logSettingsUpdate).not.toHaveBeenCalled();
  });

  it("feedback settings: a failed upsert returns the error and writes no audit row", async () => {
    repos.upsertOrganizationFeedbackSettings.mockResolvedValue(saveFailed);

    const result = await updateFeedbackSettingsAction("acme", feedbackInput);

    expect(result).toEqual({ success: false, error: "Record not found" });
    expect(repos.auditHelpers.logSettingsUpdate).not.toHaveBeenCalled();
  });

  it("a successful save writes the audit row", async () => {
    repos.upsertOrganizationFeedbackSettings.mockResolvedValue({
      success: true,
      data: {},
    });

    const result = await updateFeedbackSettingsAction("acme", feedbackInput);

    expect(result).toEqual({ success: true, data: undefined });
    expect(repos.auditHelpers.logSettingsUpdate).toHaveBeenCalledOnce();
  });

  it("leads read feedback only under a Yes on reviews", async () => {
    repos.upsertOrganizationFeedbackSettings.mockResolvedValue({
      success: true,
      data: {},
    });
    const saved = async (
      propsInformReviews: "yes" | "no" | "undeclared",
    ): Promise<unknown> => {
      await updateFeedbackSettingsAction("acme", {
        ...feedbackInput,
        propsInformReviews,
        leadsReadProjectFeedback: true,
      });
      return repos.upsertOrganizationFeedbackSettings.mock.lastCall?.[1];
    };

    expect(await saved("yes")).toMatchObject({
      leadsReadProjectFeedback: true,
    });
    expect(await saved("no")).toMatchObject({
      leadsReadProjectFeedback: false,
    });
    expect(await saved("undeclared")).toMatchObject({
      leadsReadProjectFeedback: false,
    });
  });

  it("membership settings: turning conversations off saves it and audits the change", async () => {
    repos.updateOrganizationSettingsSwitches.mockResolvedValue({
      success: true,
      data: {},
    });

    // Only the changed switch is sent; auto-join keeps the stored value.
    // The settings come with the membership: no second org lookup
    repos.verifyOrgAdminAccess.mockResolvedValue({
      success: true,
      data: {
        role: "ADMIN",
        organization: {
          ...org,
          organizationSettings: {
            autoJoinByDomain: true,
            enableConversations: true,
          },
        },
      },
    });

    const result = await updateMembershipSettings({
      orgSlug: "acme",
      enableConversations: false,
    });

    expect(result).toEqual({ success: true, data: undefined });
    expect(repos.updateOrganizationSettingsSwitches).toHaveBeenCalledWith(
      "org_1",
      { autoJoinByDomain: undefined, enableConversations: false },
    );
    expect(repos.auditHelpers.logSettingsUpdate).toHaveBeenCalledWith(
      "org_1",
      "user_1",
      "membership_settings",
      { enableConversations: { old: true, new: false } },
    );
  });

  it("invalid input is refused before any session or DB call", async () => {
    const results = await Promise.all([
      updateMemberSettings({
        ...memberInput,
        allowExternalFeedback: "yes",
      } as never),
      updateMembershipSettings({
        orgSlug: "acme",
        autoJoinByDomain: "yes",
      } as never),
      updateFeedbackSettingsAction("acme", {
        ...feedbackInput,
        allowAnonymousFeedback: "true",
      } as never),
    ]);

    for (const result of results) {
      expect(result).toEqual({ success: false, error: "Invalid settings" });
    }
    expect(auth).not.toHaveBeenCalled();
    expect(repos.verifyOrgAdminAccess).not.toHaveBeenCalled();
  });
});
