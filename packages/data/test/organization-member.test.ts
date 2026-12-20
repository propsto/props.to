import { describe, expect, it } from "vitest";
import { db } from "../db";
import { getFeedbackForUser } from "../repos/feedback";
import { removeOrganizationMember } from "../repos/organization";
import {
  createUserOrgSlugFromEmail,
  getUserByEmail,
  getUserOrgSlug,
} from "../repos/user";
import { deliveryEmail } from "../utils/domain-membership";
import {
  addMember,
  createOrganization,
  createTemplate,
  createUser,
} from "./fixtures";

// Leaving a company must not cost a person their account or their feedback,
// and must not leave them a way back into the org they were removed from.
describe("removeOrganizationMember", () => {
  it("keeps the person's account and feedback, reachable through the personal email", async () => {
    const org = await createOrganization("acme");
    const hostedDomain = `${org.name}.com`;
    await db.organization.update({
      where: { id: org.id },
      data: { hostedDomain },
    });
    const owner = await createUser("owner");
    await addMember(owner.id, org.id, "OWNER");

    const created = await createUser("ana");
    const personalEmail = `${created.id}@personal.example.com`;
    const ana = await db.user.update({
      where: { id: created.id },
      data: {
        // As Google sent it: the org's domain is stored lowercased
        hostedDomain: hostedDomain.toUpperCase(),
        isGoogleWorkspaceAdmin: true,
        // Stored as typed; sign-in ignores case
        personalEmail: personalEmail.toUpperCase(),
        personalEmailVerified: new Date(),
      },
    });
    await addMember(ana.id, org.id);
    const template = await createTemplate(org.id);
    await db.feedback.create({
      data: {
        userId: ana.id,
        organizationId: org.id,
        templateId: template.id,
        visibility: "ORGANIZATION",
        status: "APPROVED",
        submitterId: owner.id,
        fieldsData: { q: "kept" },
      },
    });
    // While a member, mail goes to the work address
    expect(deliveryEmail(ana)).toBe(ana.email);

    const removed = await removeOrganizationMember({
      userId: ana.id,
      organizationId: org.id,
      actorId: owner.id,
    });
    expect(removed.success).toBe(true);

    const after = await db.user.findUniqueOrThrow({ where: { id: ana.id } });
    // The org's domain is gone from the account: with it, a sign-in by
    // password or personal email would be offered the domain's join step
    // again, as an admin for a former Workspace admin
    expect(after.hostedDomain).toBeNull();
    expect(after.isGoogleWorkspaceAdmin).toBe(false);
    expect(
      await db.organizationMember.count({ where: { userId: ana.id } }),
    ).toBe(0);
    // Mail follows them, and the personal email opens the same account
    expect(deliveryEmail(after)).toBe(after.personalEmail);
    expect((await getUserByEmail(personalEmail)).data?.id).toBe(ana.id);
    // What they received is still theirs
    const kept = await getFeedbackForUser(ana.id);
    expect(kept.data?.total).toBe(1);
  });

  it("leaves the Workspace domain of a member who belongs to another company", async () => {
    const org = await createOrganization("globex");
    await db.organization.update({
      where: { id: org.id },
      data: { hostedDomain: `${org.name}.com` },
    });
    const owner = await createUser("owner");
    await addMember(owner.id, org.id, "OWNER");
    const created = await createUser("guest");
    const guest = await db.user.update({
      where: { id: created.id },
      data: { hostedDomain: "elsewhere.example.com" },
    });
    await addMember(guest.id, org.id);

    await removeOrganizationMember({
      userId: guest.id,
      organizationId: org.id,
      actorId: owner.id,
    });

    const after = await db.user.findUniqueOrThrow({ where: { id: guest.id } });
    expect(after.hostedDomain).toBe("elsewhere.example.com");
  });
});

describe("createUserOrgSlugFromEmail", () => {
  it("numbers the username when the email's local part is taken in that org only", async () => {
    const org = await createOrganization("acme");
    const other = await createOrganization("other");
    const join = async (organizationId: string) => {
      const user = await createUser("ana");
      const created = await createUserOrgSlugFromEmail({
        userId: user.id,
        organizationId,
        email: "Ana.Lopez_R@acme.com",
      });
      expect(created.success).toBe(true);
      const stored = await getUserOrgSlug({ userId: user.id, organizationId });
      return stored.data?.slug;
    };

    expect(await join(org.id)).toBe("analopez_r");
    expect(await join(org.id)).toBe("analopez_r1");
    expect(await join(org.id)).toBe("analopez_r2");
    expect(await join(other.id)).toBe("analopez_r");
  });
});
