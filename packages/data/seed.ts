import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { bootstrapTemplates } from "./bootstrap";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

// Use deterministic UUIDs for seeded entities to ensure consistency across builds.
// Only the app Vercel build seeds previews (PREVIEW_SEED=1), but every reseed
// must keep user IDs stable so existing sessions stay valid.
const SEED_IDS = {
  // Users
  mike: "00000000-0000-0000-0000-000000000001",
  bob: "00000000-0000-0000-0000-000000000002",
  john: "00000000-0000-0000-0000-000000000003",
  jane: "00000000-0000-0000-0000-000000000004",
  carol: "00000000-0000-0000-0000-000000000005",
  vera: "00000000-0000-0000-0000-000000000008",
  rita: "00000000-0000-0000-0000-000000000006",
  dana: "00000000-0000-0000-0000-000000000007",
  olga: "00000000-0000-0000-0000-000000000031",
  sam: "00000000-0000-0000-0000-000000000032",
  dev: "00000000-0000-0000-0000-000000000033",
  omar: "00000000-0000-0000-0000-000000000034",
  nina: "00000000-0000-0000-0000-000000000035",
  // Organizations
  acme: "00000000-0000-0000-0000-000000000010",
  globex: "00000000-0000-0000-0000-000000000011",
  harbor: "00000000-0000-0000-0000-000000000012",
  // Group
  marketing: "00000000-0000-0000-0000-000000000020",
};

async function main() {
  // Clean up existing data in reverse dependency order
  await prisma.emailOutbox.deleteMany();
  await prisma.organizationInvite.deleteMany(); // invitedBy is RESTRICT, so before users
  await prisma.goal.deleteMany();
  await prisma.feedbackValue.deleteMany();
  await prisma.feedback.deleteMany();
  await prisma.feedbackLink.deleteMany();
  await prisma.templateField.deleteMany();
  await prisma.groupAdmin.deleteMany();
  await prisma.group.deleteMany();
  await prisma.organizationMember.deleteMany();
  await prisma.feedbackTemplate.deleteMany();
  await prisma.templateCategory.deleteMany();
  await prisma.orgValue.deleteMany();
  await prisma.orgLevel.deleteMany();
  await prisma.slug.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  console.log("Cleared existing seed data.");

  // Create root user (Mike Ryan) - personal account with GLOBAL scope slug
  const mike = await prisma.user.create({
    data: {
      id: SEED_IDS.mike,
      email: "mike.ryan@example.com",
      firstName: "Mike",
      lastName: "Ryan",
      role: "USER",
      createdAt: new Date(),
      updatedAt: new Date(),
      image: "https://avatars.githubusercontent.com/u/1?v=4",
      dateOfBirth: new Date("1985-11-03"),
      password: await hash("P4ssw0rd", 10),
      onboardingCompletedAt: new Date(), // Mark as onboarding completed for E2E tests
      slug: {
        create: {
          slug: "mikeryan",
          scope: "GLOBAL",
          scopedToOrgId: null,
        },
      },
    },
  });

  // Create Mike's privacy settings (public profile for E2E testing)
  await prisma.userPrivacySettings.create({
    data: {
      userId: mike.id,
      profileVisibility: "PUBLIC",
      allowFeedbackFromAnyone: true,
      showEmailInProfile: false,
    },
  });

  // Create Organization (Acme Inc.) with GLOBAL scope slug
  const acme = await prisma.organization.create({
    data: {
      id: SEED_IDS.acme,
      name: "Acme Inc.",
      hostedDomain: "acme.com",
      slug: {
        create: {
          slug: "acme",
          scope: "GLOBAL",
          scopedToOrgId: null,
        },
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });

  // Add Mike as OWNER of the organization (for E2E testing)
  await prisma.organizationMember.create({
    data: {
      user: { connect: { id: mike.id } },
      organization: { connect: { id: acme.id } },
      role: "OWNER",
      joinedAt: new Date(),
    },
  });

  // Create Org Admin (Bob Jones) - org user with ORGANIZATION scope slug
  const bob = await prisma.user.create({
    data: {
      id: SEED_IDS.bob,
      email: "bob.jones@acme.com",
      password: await hash("P4ssw0rd", 10),
      firstName: "Bob",
      lastName: "Jones",
      role: "USER",
      hostedDomain: "acme.com",
      createdAt: new Date(),
      updatedAt: new Date(),
      slug: { create: { slug: "bobjones", scope: "GLOBAL" } },
    },
  });

  // Add Bob as ADMIN of the organization
  await prisma.organizationMember.create({
    data: {
      user: { connect: { id: bob.id } },
      organization: { connect: { id: acme.id } },
      role: "ADMIN",
      joinedAt: new Date(),
    },
  });

  // Create Org User 1 (John Doe) - org user with ORGANIZATION scope slug
  const john = await prisma.user.create({
    data: {
      id: SEED_IDS.john,
      email: "john.doe@acme.com",
      password: await hash("P4ssw0rd", 10),
      firstName: "John",
      lastName: "Doe",
      role: "USER",
      hostedDomain: "acme.com",
      dateOfBirth: new Date("1990-01-15"),
      personalEmail: "john.personal@example.com",
      personalEmailVerified: new Date(),
      onboardingCompletedAt: new Date(), // dual-member user signs in directly in E2E
      createdAt: new Date(),
      updatedAt: new Date(),
      slug: { create: { slug: "johndoe", scope: "GLOBAL" } },
    },
  });

  // Add John as MEMBER of the organization
  await prisma.organizationMember.create({
    data: {
      user: { connect: { id: john.id } },
      organization: { connect: { id: acme.id } },
      role: "MEMBER",
      joinedAt: new Date(),
    },
  });

  // Create Org User 2 (Jane Smith) - org user with ORGANIZATION scope slug
  const jane = await prisma.user.create({
    data: {
      id: SEED_IDS.jane,
      email: "jane.smith@acme.com",
      password: await hash("P4ssw0rd", 10),
      firstName: "Jane",
      lastName: "Smith",
      role: "USER",
      hostedDomain: "acme.com",
      dateOfBirth: new Date("1991-06-20"),
      personalEmail: "jane.personal@example.com",
      personalEmailVerified: new Date(),
      onboardingCompletedAt: new Date(), // conversation subject signs in directly in E2E
      createdAt: new Date(),
      updatedAt: new Date(),
      slug: { create: { slug: "janesmith", scope: "GLOBAL" } },
    },
  });

  // Add Jane as MEMBER of the organization
  await prisma.organizationMember.create({
    data: {
      user: { connect: { id: jane.id } },
      organization: { connect: { id: acme.id } },
      role: "MEMBER",
      joinedAt: new Date(),
    },
  });

  // Acme MEMBER the member-management E2E removes: org-scoped slug "rita.stone"
  // (so /acme/rita.stone/... resolves) and the org link "Rita at Acme"
  const rita = await prisma.user.create({
    data: {
      id: SEED_IDS.rita,
      email: "rita.stone@acme.com",
      password: await hash("P4ssw0rd", 10),
      firstName: "Rita",
      lastName: "Stone",
      role: "USER",
      hostedDomain: "acme.com",
      dateOfBirth: new Date("1992-03-10"),
      personalEmail: "rita.personal@example.com",
      personalEmailVerified: new Date(),
      onboardingCompletedAt: new Date(),
      slug: { create: { slug: "ritastone", scope: "GLOBAL" } },
    },
  });
  await prisma.slug.create({
    data: {
      slug: "rita.stone",
      scope: "ORGANIZATION",
      scopedToOrgId: acme.id,
      orgSlugOwnerId: rita.id,
    },
  });
  await prisma.organizationMember.create({
    data: {
      user: { connect: { id: rita.id } },
      organization: { connect: { id: acme.id } },
      role: "MEMBER",
    },
  });

  // acme.com address that is not an Acme member, for the invite E2E: a Workspace
  // org only accepts company-domain invites. Password account (no hostedDomain),
  // so sign-in goes straight to the app instead of the domain-join step.
  await prisma.user.create({
    data: {
      id: SEED_IDS.dana,
      email: "dana.price@acme.com",
      password: await hash("P4ssw0rd", 10),
      firstName: "Dana",
      lastName: "Price",
      role: "USER",
      dateOfBirth: new Date("1991-09-12"),
      onboardingCompletedAt: new Date(),
      slug: { create: { slug: "danaprice", scope: "GLOBAL" } },
    },
  });

  // Second organization (Globex) for tenant-isolation tests.
  // Carol owns it; John is ADMIN here and MEMBER of Acme (dual membership).
  const globex = await prisma.organization.create({
    data: {
      id: SEED_IDS.globex,
      name: "Globex Corp.",
      hostedDomain: "globex.com",
      slug: {
        create: { slug: "globex", scope: "GLOBAL", scopedToOrgId: null },
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });

  const carol = await prisma.user.create({
    data: {
      id: SEED_IDS.carol,
      email: "carol.white@globex.com",
      password: await hash("P4ssw0rd", 10),
      firstName: "Carol",
      lastName: "White",
      role: "USER",
      hostedDomain: "globex.com",
      dateOfBirth: new Date("1988-06-20"),
      personalEmail: "carol.personal@example.com",
      personalEmailVerified: new Date(),
      onboardingCompletedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      slug: { create: { slug: "carolwhite", scope: "GLOBAL" } },
    },
  });

  await prisma.organizationMember.create({
    data: {
      user: { connect: { id: carol.id } },
      organization: { connect: { id: globex.id } },
      role: "OWNER",
      joinedAt: new Date(),
    },
  });

  // In no organization: the outside giver (a client, a visitor) in the E2E
  // suites, since giving feedback takes an account
  const vera = await prisma.user.create({
    data: {
      id: SEED_IDS.vera,
      email: "vera.visitor@example.com",
      password: await hash("P4ssw0rd", 10),
      firstName: "Vera",
      lastName: "Visitor",
      role: "USER",
      dateOfBirth: new Date("1991-03-14"),
      personalEmail: "vera.personal@example.com",
      personalEmailVerified: new Date(),
      onboardingCompletedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      slug: { create: { slug: "veravisitor", scope: "GLOBAL" } },
    },
  });

  // Org-scoped slugs must be owned via orgSlugOwnerId, or /<org>/<user>/... never resolves
  await prisma.slug.createMany({
    data: [
      { slug: "bob.jones", scopedToOrgId: acme.id, orgSlugOwnerId: bob.id },
      { slug: "john.doe", scopedToOrgId: acme.id, orgSlugOwnerId: john.id },
      { slug: "jane.smith", scopedToOrgId: acme.id, orgSlugOwnerId: jane.id },
      {
        slug: "carol.white",
        scopedToOrgId: globex.id,
        orgSlugOwnerId: carol.id,
      },
    ].map(s => ({ ...s, scope: "ORGANIZATION" as const })),
  });

  await prisma.slug.create({
    data: {
      slug: "john.doe",
      scope: "ORGANIZATION",
      scopedToOrgId: globex.id,
      orgSlugOwnerId: john.id,
    },
  });
  await prisma.organizationMember.create({
    data: {
      user: { connect: { id: john.id } },
      organization: { connect: { id: globex.id } },
      role: "ADMIN",
      joinedAt: new Date(),
    },
  });

  // Create Marketing Group with ORGANIZATION scope slug. PUBLIC so the
  // team-feedback E2E can reach /acme/marketing signed out (a client would).
  const marketingGroup = await prisma.group.create({
    data: {
      id: SEED_IDS.marketing,
      name: "Marketing",
      description: "The Acme marketing team",
      visibility: "PUBLIC",
      organization: { connect: { id: acme.id } },
      slug: {
        create: {
          slug: "marketing",
          scope: "ORGANIZATION",
          scopedToOrgId: acme.id,
        },
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });

  // A subgroup of Marketing: the parent page lists it, its page loads
  await prisma.group.create({
    data: {
      name: "Launch Crew",
      description: "Product launches",
      visibility: "PUBLIC",
      parent: { connect: { id: marketingGroup.id } },
      organization: { connect: { id: acme.id } },
      slug: {
        create: {
          slug: "launch-crew",
          scope: "ORGANIZATION",
          scopedToOrgId: acme.id,
        },
      },
      users: { connect: { id: SEED_IDS.jane } },
    },
  });

  // Assign John as admin to Marketing Group
  await prisma.groupAdmin.create({
    data: {
      user: { connect: { id: john.id } },
      group: { connect: { id: marketingGroup.id } },
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });

  // Assign Jane to Marketing Group as user
  await prisma.group.update({
    where: {
      id: marketingGroup.id,
    },
    data: {
      users: {
        connect: { id: jane.id },
      },
    },
  });

  // Acme demo values (the values layer exists for an org when it has rows)
  await prisma.orgValue.createMany({
    data: [
      {
        name: "Ownership",
        description: "Takes responsibility for outcomes, not just tasks",
      },
      {
        name: "Candor",
        description: "Says what they think, kindly and directly",
      },
      {
        name: "Craft",
        description: "Cares about the quality of the work",
      },
    ].map((value, order) => ({ ...value, order, organizationId: acme.id })),
  });

  // Acme demo levels (the levels layer exists for an org when it has rows)
  await prisma.orgLevel.createMany({
    data: [
      { name: "Associate", summary: "Delivers well-scoped work with guidance" },
      {
        name: "Senior",
        summary: "Owns problems end to end and unblocks others",
        rubric: [
          {
            title: "Scope",
            body: "Leads a project from problem to launch without hand-holding",
          },
          {
            title: "Collaboration",
            body: "Reviews others' work and shares context before it is asked for",
          },
        ],
      },
      {
        name: "Lead",
        summary: "Sets direction and grows the people around them",
      },
    ].map((level, order) => ({ ...level, order, organizationId: acme.id })),
  });

  // What Candor looks like at Senior, shown beside the form for John
  const seniorLevel = await prisma.orgLevel.findUniqueOrThrow({
    where: {
      organizationId_name: { organizationId: acme.id, name: "Senior" },
    },
  });
  const candorValue = await prisma.orgValue.findFirstOrThrow({
    where: { organizationId: acme.id, name: "Candor" },
  });
  await prisma.orgLevelValueExpectation.create({
    data: {
      levelId: seniorLevel.id,
      valueId: candorValue.id,
      text: "Raises risks in the open before they become surprises",
    },
  });

  // John is the one Acme member with a level assigned
  await prisma.organizationMember.update({
    where: {
      userId_organizationId: { userId: john.id, organizationId: acme.id },
    },
    data: {
      level: {
        connect: {
          organizationId_name: { organizationId: acme.id, name: "Senior" },
        },
      },
    },
  });

  // Global categories and default templates come from the shared bootstrap
  const { propsTemplate, threeSixtyTemplate } =
    await bootstrapTemplates(prisma);

  // Associate Templates to Root User (Mike Ryan)
  await prisma.user.update({
    where: {
      id: mike.id,
    },
    data: {
      templates: {
        connect: [{ id: propsTemplate }, { id: threeSixtyTemplate }],
      },
    },
  });

  // Create sample feedback links for Mike
  await prisma.feedbackLink.create({
    data: {
      name: "Give me Props",
      slug: "mike-props",
      userId: mike.id,
      templateId: propsTemplate,
      feedbackType: "RECOGNITION",
      visibility: "PRIVATE",
      isActive: true,
    },
  });

  // Create a hidden feedback link for Mike (for testing hidden links feature)
  await prisma.feedbackLink.create({
    data: {
      name: "Private 1:1 Feedback",
      slug: "mike-hidden",
      userId: mike.id,
      templateId: propsTemplate,
      feedbackType: "THREE_SIXTY",
      visibility: "PRIVATE",
      isActive: true,
      isHidden: true,
    },
  });

  // Org-scoped links: one per org, used by the tenant-isolation E2E
  const johnAcmeLink = await prisma.feedbackLink.create({
    data: {
      name: "John at Acme",
      slug: "john-acme",
      userId: john.id,
      organizationId: acme.id,
      templateId: propsTemplate,
      isActive: true,
    },
  });
  await prisma.feedbackLink.create({
    data: {
      name: "Rita at Acme",
      slug: "rita-acme",
      userId: rita.id,
      organizationId: acme.id,
      templateId: propsTemplate,
      isActive: true,
    },
  });
  await prisma.feedbackLink.create({
    data: {
      name: "Carol at Globex",
      slug: "carol-globex",
      userId: carol.id,
      organizationId: globex.id,
      templateId: propsTemplate,
      isActive: true,
    },
  });

  // Team link: the Marketing group is the recipient (no userId), so
  // submissions land on the team's record, never a member's
  await prisma.feedbackLink.create({
    data: {
      name: "Feedback for Marketing",
      slug: "team",
      groupId: marketingGroup.id,
      organizationId: acme.id,
      templateId: propsTemplate,
      isActive: true,
    },
  });

  // An Acme entity: feedback about the website, never about a person
  // (entity-links E2E submits to /acme/website/feedback)
  await prisma.entity.create({
    data: {
      name: "Acme Website",
      description: "Tell us what you think of acme.com",
      organization: { connect: { id: acme.id } },
      slug: {
        create: {
          slug: "website",
          scope: "ORGANIZATION",
          scopedToOrgId: acme.id,
        },
      },
      feedbackLinks: {
        create: {
          name: "Website feedback",
          slug: "feedback",
          organizationId: acme.id,
          templateId: propsTemplate,
          visibility: "PUBLIC",
          isActive: true,
        },
      },
    },
  });

  // Pending org submissions to John, held for moderation (moderation E2E
  // approves one and rejects the other as Mike, the Acme owner)
  await prisma.feedback.createMany({
    data: ["approve", "reject"].map(kind => ({
      userId: john.id,
      submitterId: jane.id,
      submitterEmail: jane.email!,
      organizationId: acme.id,
      linkId: johnAcmeLink.id,
      feedbackType: "RECOGNITION" as const,
      visibility: "PRIVATE" as const,
      status: "PENDING_MODERATION" as const,
      templateId: propsTemplate,
      fieldsData: {
        "What do you appreciate about this person?": `Pending feedback to ${kind}`,
      },
    })),
  });

  // Create sample feedback for Mike from Jane
  await prisma.feedback.create({
    data: {
      userId: mike.id,
      submitterId: jane.id,
      submitterEmail: jane.email!,
      feedbackType: "RECOGNITION",
      visibility: "PRIVATE",
      status: "APPROVED",
      templateId: propsTemplate,
      fieldsData: {
        "What do you appreciate about this person?":
          "Mike always goes above and beyond to help the team succeed. His technical expertise is invaluable!",
      },
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
    },
  });

  // Create sample feedback for Mike from John
  await prisma.feedback.create({
    data: {
      userId: mike.id,
      submitterId: john.id,
      submitterEmail: john.email!,
      feedbackType: "RECOGNITION",
      visibility: "PRIVATE",
      status: "APPROVED",
      templateId: propsTemplate,
      fieldsData: {
        "What do you appreciate about this person?":
          "Great collaboration on the marketing project. Really appreciated the quick turnaround on deliverables.",
      },
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
    },
  });

  // Acme feedback to Mike tagged with a value (values layer E2E filters by it)
  const candor = await prisma.orgValue.findFirstOrThrow({
    where: { organizationId: acme.id, name: "Candor" },
  });
  await prisma.feedback.create({
    data: {
      userId: mike.id,
      submitterId: john.id,
      submitterEmail: john.email!,
      organizationId: acme.id,
      feedbackType: "RECOGNITION",
      visibility: "PRIVATE",
      status: "APPROVED",
      templateId: propsTemplate,
      fieldsData: {
        "What do you appreciate about this person?":
          "Told us early that the launch plan would slip, with a fix ready.",
      },
      values: { create: { valueId: candor.id } },
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
    },
  });

  // Older feedback and audit entries so the received list and the audit log
  // have more than one page (page size 20)
  await prisma.feedback.createMany({
    data: Array.from({ length: 22 }, (_, i) => ({
      userId: mike.id,
      submitterId: jane.id,
      submitterEmail: jane.email!,
      feedbackType: "RECOGNITION" as const,
      visibility: "PRIVATE" as const,
      status: "APPROVED" as const,
      templateId: propsTemplate,
      fieldsData: {
        "What do you appreciate about this person?": `Older seeded feedback #${i + 1}`,
      },
      createdAt: new Date(Date.now() - (10 + i) * 24 * 60 * 60 * 1000),
    })),
  });
  await prisma.auditLog.createMany({
    data: Array.from({ length: 25 }, (_, i) => ({
      organizationId: acme.id,
      actorId: mike.id,
      action: "SETTINGS_UPDATED" as const,
      resourceType: "settings",
      createdAt: new Date(Date.now() - (10 + i) * 24 * 60 * 60 * 1000),
    })),
  });

  // Harbor Studio: an agency with clients and projects, for the client and
  // project flows (client-projects E2E, and by hand on a preview). It declares
  // that props may inform reviews, so its admin Feedback page is open, and
  // keeps outside feedback off org-wide: outsiders get in through a client.
  // It also lets leads read feedback to their clients' and projects' people.
  //   Olga (OWNER)  in no group
  //   Sam           on the client Tidewater itself (which he leads) and on Tidewater Site
  //   Dev           on Tidewater App and on the closed Tidewater Pilot
  //   Omar          on Kestrel, a client that takes no outside feedback
  //   Nina          on the internal People team only
  const harbor = await prisma.organization.create({
    data: {
      id: SEED_IDS.harbor,
      name: "Harbor Studio",
      hostedDomain: "harbor.dev",
      slug: {
        create: { slug: "harbor", scope: "GLOBAL", scopedToOrgId: null },
      },
      feedbackSettings: {
        create: {
          propsInformReviews: true,
          leadsReadProjectFeedback: true,
          allowAnonymousFeedback: true,
        },
      },
    },
  });
  const harborPerson = async (
    id: string,
    firstName: string,
    lastName: string,
    role: "OWNER" | "MEMBER" = "MEMBER",
  ) => {
    const handle = `${firstName}.${lastName}`.toLowerCase();
    const user = await prisma.user.create({
      data: {
        id,
        email: `${handle}@harbor.dev`,
        password: await hash("P4ssw0rd", 10),
        firstName,
        lastName,
        role: "USER",
        hostedDomain: "harbor.dev",
        dateOfBirth: new Date("1990-01-01"),
        personalEmail: `${handle}@example.com`,
        personalEmailVerified: new Date(),
        onboardingCompletedAt: new Date(),
        slug: { create: { slug: handle.replace(".", ""), scope: "GLOBAL" } },
      },
    });
    await prisma.organizationMember.create({
      data: {
        userId: user.id,
        organizationId: harbor.id,
        role,
        joinedAt: new Date(),
      },
    });
    await prisma.slug.create({
      data: {
        slug: handle,
        scope: "ORGANIZATION",
        scopedToOrgId: harbor.id,
        orgSlugOwnerId: user.id,
      },
    });
    // /harbor/<first.last>/<first>-harbor
    const link = await prisma.feedbackLink.create({
      data: {
        name: `${firstName} at Harbor`,
        slug: `${firstName.toLowerCase()}-harbor`,
        userId: user.id,
        organizationId: harbor.id,
        templateId: propsTemplate,
        visibility: "ORGANIZATION",
        isActive: true,
      },
    });
    return { id: user.id, name: `${firstName} ${lastName}`, linkId: link.id };
  };
  await harborPerson(SEED_IDS.olga, "Olga", "Reyes", "OWNER");
  const sam = await harborPerson(SEED_IDS.sam, "Sam", "Lee");
  const dev = await harborPerson(SEED_IDS.dev, "Dev", "Patel");
  const omar = await harborPerson(SEED_IDS.omar, "Omar", "Diaz");
  const nina = await harborPerson(SEED_IDS.nina, "Nina", "Cho");

  const harborGroup = (data: {
    name: string;
    slug: string;
    description: string;
    visibility?: "PUBLIC" | "ORGANIZATION";
    isProject?: boolean;
    allowExternalFeedback?: boolean;
    closedAt?: Date;
    parentGroupId?: string;
    memberIds: string[];
    leadId?: string;
    teamLink?: boolean;
  }) =>
    prisma.group.create({
      data: {
        name: data.name,
        description: data.description,
        visibility: data.visibility ?? "PUBLIC",
        isProject: data.isProject,
        allowExternalFeedback: data.allowExternalFeedback,
        closedAt: data.closedAt,
        ...(data.parentGroupId && {
          parent: { connect: { id: data.parentGroupId } },
        }),
        organization: { connect: { id: harbor.id } },
        slug: {
          create: {
            slug: data.slug,
            scope: "ORGANIZATION",
            scopedToOrgId: harbor.id,
          },
        },
        users: { connect: data.memberIds.map(id => ({ id })) },
        ...(data.leadId && { admins: { create: { userId: data.leadId } } }),
        // /harbor/<group>/team: the group itself is the recipient
        ...(data.teamLink && {
          feedbackLinks: {
            create: {
              name: `Feedback for ${data.name}`,
              slug: "team",
              organization: { connect: { id: harbor.id } },
              template: { connect: { id: propsTemplate } },
              isActive: true,
            },
          },
        }),
      },
    });
  // A client open to feedback from signed-in outsiders, with three projects
  const tidewater = await harborGroup({
    name: "Tidewater",
    slug: "tidewater",
    description: "Tidewater Logistics account",
    isProject: true,
    allowExternalFeedback: true,
    memberIds: [sam.id],
    leadId: sam.id,
  });
  const tidewaterApp = await harborGroup({
    name: "Tidewater App",
    slug: "tidewater-app",
    description: "Driver app rebuild",
    parentGroupId: tidewater.id,
    memberIds: [dev.id],
    teamLink: true,
  });
  const tidewaterSite = await harborGroup({
    name: "Tidewater Site",
    slug: "tidewater-site",
    description: "Marketing site",
    parentGroupId: tidewater.id,
    memberIds: [sam.id],
  });
  // Closed: its page stays, its team link takes no more feedback
  await harborGroup({
    name: "Tidewater Pilot",
    slug: "tidewater-pilot",
    description: "The 2025 pilot",
    parentGroupId: tidewater.id,
    closedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    memberIds: [dev.id],
    teamLink: true,
  });
  // A client for members' eyes only that takes no outside feedback
  const kestrel = await harborGroup({
    name: "Kestrel",
    slug: "kestrel",
    description: "Kestrel Bank account",
    visibility: "ORGANIZATION",
    isProject: true,
    memberIds: [omar.id],
  });
  // An internal team: not client work, so its people show under "Also at"
  await harborGroup({
    name: "People team",
    slug: "people-team",
    description: "HR and recruiting",
    visibility: "ORGANIZATION",
    memberIds: [nina.id],
  });

  // Props written under the declaration, each with the recipient's clients
  // and projects frozen on it: what the admin Feedback page lists and filters
  const [whatField] = await prisma.templateField.findMany({
    where: { templateId: propsTemplate },
    orderBy: { order: "asc" },
  });
  const daysAgo = (days: number): Date =>
    new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const harborProp = (data: {
    to: { id: string; linkId: string };
    from?: { id: string; name: string };
    text: string;
    projects: { id: string; name: string }[];
    relationship?: "PEER" | "CLIENT" | "CROSS_TEAM";
    status?: "APPROVED" | "PENDING_MODERATION";
    days: number;
  }) =>
    prisma.feedback.create({
      data: {
        userId: data.to.id,
        linkId: data.to.linkId,
        organizationId: harbor.id,
        organizationNameSnapshot: harbor.name,
        templateId: propsTemplate,
        feedbackType: "RECOGNITION",
        // No giver at all on an anonymous prop
        visibility: data.from ? "ORGANIZATION" : "ANONYMOUS",
        submitterId: data.from?.id,
        submitterNameSnapshot: data.from?.name,
        relationship: data.from ? data.relationship : undefined,
        status: data.status ?? "APPROVED",
        informsReviewsSnapshot: true,
        adminReadShownSnapshot: true,
        leadReadShownSnapshot: true,
        recipientProjects: data.projects.map(group => group.name),
        recipientProjectIds: data.projects.map(group => group.id),
        fieldsData: { [whatField!.id]: data.text },
        createdAt: daysAgo(data.days),
      },
    });
  const veraGiver = { id: vera.id, name: "Vera Visitor" };
  await harborProp({
    to: dev,
    from: sam,
    text: "Dev untangled the Tidewater release pipeline before the driver app launch.",
    projects: [tidewater, tidewaterApp],
    relationship: "PEER",
    days: 12,
  });
  await harborProp({
    to: sam,
    from: veraGiver,
    text: "Sam kept the Tidewater site launch calm and told us early about the delay.",
    projects: [tidewater, tidewaterSite],
    relationship: "CLIENT",
    days: 9,
  });
  await harborProp({
    to: nina,
    from: dev,
    text: "Nina made the hiring loop for the new designers quick and fair.",
    projects: [],
    relationship: "CROSS_TEAM",
    days: 7,
  });
  await harborProp({
    to: omar,
    from: nina,
    text: "Omar's Kestrel audit prep saved the compliance review a week.",
    projects: [kestrel],
    relationship: "CROSS_TEAM",
    days: 3,
  });
  await harborProp({
    to: dev,
    text: "Dev's Tidewater code reviews are thorough and never unkind.",
    projects: [tidewater, tidewaterApp],
    days: 20,
  });
  // From a client, still waiting for an admin in the moderation queue
  await harborProp({
    to: dev,
    from: veraGiver,
    text: "Dev walked our dispatch team through the Tidewater app beta in person.",
    projects: [tidewater, tidewaterApp],
    relationship: "CLIENT",
    status: "PENDING_MODERATION",
    days: 1,
  });

  // Create a goal for Mike
  await prisma.goal.create({
    data: {
      userId: mike.id,
      title: "Improve public speaking skills",
      description: "Get better at presenting to large audiences",
      status: "IN_PROGRESS",
      progress: 30,
      targetDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days from now
    },
  });

  console.log("Seed script completed successfully!");
}

main()
  .catch(e => {
    console.error("Error seeding data:", e);
    throw e;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
