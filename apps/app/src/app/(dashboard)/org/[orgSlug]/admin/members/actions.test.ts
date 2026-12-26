import { expect, it, vi } from "vitest";
import { sendOrgInviteEmail } from "@propsto/email";
import { inviteMembersAction, resendInviteAction } from "./actions";

vi.mock("@/server/auth.server", () => ({
  auth: async () => ({
    user: { id: "user_1", firstName: "Ada", lastName: "Lovelace" },
  }),
}));
vi.mock("@propsto/data/repos", () => ({
  verifyOrgAdminAccess: async () => ({
    success: true,
    data: { role: "ADMIN", organization: { id: "org_1", name: "Acme" } },
  }),
  getUserByEmail: async () => ({ success: true, data: null }),
  getOrganizationInviteByEmail: async () => ({ success: true, data: null }),
  createOrganizationInvite: async () => ({
    success: true,
    data: { token: "first" },
  }),
  resendOrganizationInvite: async () => ({
    success: true,
    data: { token: "second", email: "member@example.com", role: "MEMBER" },
  }),
}));
vi.mock("@propsto/email", () => ({
  sendOrgInviteEmail: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("@propsto/constants/server", () => ({
  constServer: { AUTH_URL: "https://auth.example.com" },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

it("includes the admin's full name in new and resent invitations", async () => {
  const email = "member@example.com";
  await inviteMembersAction("acme", { emails: [email], role: "MEMBER" });
  await resendInviteAction("acme", "invite_1");

  const details = expect.objectContaining({ inviterName: "Ada Lovelace" });
  expect(sendOrgInviteEmail).toHaveBeenNthCalledWith(1, email, details);
  expect(sendOrgInviteEmail).toHaveBeenNthCalledWith(2, email, details);
});
