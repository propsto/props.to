import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getConversationsForSubject,
  getMembershipByOrgSlug,
  getOrgMemberBySlug,
  logConversationView,
} from "@propsto/data/repos";
import { getConversationAccess } from "@/server/conversation-access";
import { NoConversationAccess } from "./no-access";
import MemberConversationsPage from "./page";

vi.mock("@propsto/data/repos", () => ({
  getAttachableFeedback: vi.fn(async () => ({ success: true, data: [] })),
  getConversationsForSubject: vi.fn(),
  getMembershipByOrgSlug: vi.fn(),
  getOrgMemberBySlug: vi.fn(),
  getOrgValues: vi.fn(async () => ({ success: true, data: [] })),
  logConversationView: vi.fn(),
}));
vi.mock("@propsto/constants/server", () => ({
  constServer: { AUTH_URL: "http://auth" },
}));
vi.mock("@/server/auth.server", () => ({
  auth: vi.fn(async () => ({ user: { id: "viewer" } })),
}));
vi.mock("@/lib/org-layers", () => ({
  getOrgLayers: vi.fn(async () => ({ conversations: true, values: false })),
}));
vi.mock("@/server/conversation-access", () => ({
  canAddStage: () => true,
  getConversationAccess: vi.fn(),
}));
vi.mock("./conversation-controls", () => ({
  AddStepDialog: () => null,
  AttachEvidenceForm: () => null,
  OpenConversationDialog: () => null,
  ResolveButton: () => null,
}));

const ORG = { id: "org", name: "Org" };
const SUBJECT = {
  id: "subject",
  firstName: "Sam",
  lastName: "Lee",
  email: "s@x",
};
const LEAD_ACCESS = {
  isSubject: false,
  canRead: true,
  canReadInternal: true,
  canWrite: true,
  canCreateFinal: false,
};
const render = () =>
  MemberConversationsPage({
    params: Promise.resolve({ orgSlug: "org", memberSlug: "sam" }),
  });

describe("MemberConversationsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getMembershipByOrgSlug).mockResolvedValue({
      success: true,
      data: { organization: ORG },
    } as never);
    vi.mocked(getOrgMemberBySlug).mockResolvedValue({
      success: true,
      data: { user: SUBJECT },
    } as never);
    vi.mocked(getConversationsForSubject).mockResolvedValue({
      success: true,
      data: [
        {
          id: "c1",
          status: "OPEN",
          value: null,
          levelNameSnapshot: null,
          createdAt: new Date(),
          openedBy: null,
          steps: [],
          evidence: [],
        },
      ],
    } as never);
  });

  it("shows the no-access screen, and records nothing, to a viewer without access", async () => {
    vi.mocked(getConversationAccess).mockResolvedValue({
      ...LEAD_ACCESS,
      canRead: false,
      canReadInternal: false,
      canWrite: false,
    });
    const page = (await render()) as React.ReactElement;
    expect(page.type).toBe(NoConversationAccess);
    expect(logConversationView).not.toHaveBeenCalled();
  });

  it("shows the same screen when the member does not exist", async () => {
    vi.mocked(getOrgMemberBySlug).mockResolvedValue({
      success: true,
      data: null,
    } as never);
    const page = (await render()) as React.ReactElement;
    expect(page.type).toBe(NoConversationAccess);
  });

  it("shows the same screen to someone outside the organization", async () => {
    vi.mocked(getMembershipByOrgSlug).mockResolvedValue({
      success: true,
      data: null,
    } as never);
    const page = (await render()) as React.ReactElement;
    expect(page.type).toBe(NoConversationAccess);
  });

  it("records the read when a lead opens the conversations", async () => {
    vi.mocked(getConversationAccess).mockResolvedValue(LEAD_ACCESS);
    const page = (await render()) as React.ReactElement;
    expect(page.type).not.toBe(NoConversationAccess);
    expect(logConversationView).toHaveBeenCalledWith({
      organizationId: "org",
      actorId: "viewer",
      subjectUserId: "subject",
      details: {
        subjectName: "Sam Lee",
        conversations: 1,
        internalNotes: true,
      },
    });
  });

  it("records nothing when there are no conversations to read", async () => {
    vi.mocked(getConversationAccess).mockResolvedValue(LEAD_ACCESS);
    vi.mocked(getConversationsForSubject).mockResolvedValue({
      success: true,
      data: [],
    } as never);
    await render();
    expect(logConversationView).not.toHaveBeenCalled();
  });
});
