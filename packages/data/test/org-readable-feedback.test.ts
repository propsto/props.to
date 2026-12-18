import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { db } from "../db";
import {
  createFeedback,
  getLeadFeedbackProjectNames,
  getOrgReadableFeedback,
} from "../repos/feedback";
import { getLedProjects } from "../repos/group";
import {
  addMember,
  createGroupRow,
  createOrganization,
  createTemplate,
  createUser,
} from "./fixtures";

describe("getOrgReadableFeedback", () => {
  it("lists only what an admin may read and never a giver of anonymous feedback", async () => {
    const org = await createOrganization();
    const otherOrg = await createOrganization("other");
    const template = await createTemplate();
    const [ann, bob, leaver] = await Promise.all(
      ["ann", "bob", "leaver"].map(name => createUser(name)),
    );
    await addMember(ann.id, org.id);
    await addMember(bob.id, org.id);

    const link = (visibility: "ORGANIZATION" | "PRIVATE", slug: string) =>
      db.feedbackLink.create({
        data: {
          name: slug,
          slug,
          userId: bob.id,
          organizationId: org.id,
          templateId: template.id,
          visibility,
        },
      });
    const orgLink = await link("ORGANIZATION", "open");
    const privateLink = await link("PRIVATE", "closed");

    const give = (data: Partial<Prisma.FeedbackUncheckedCreateInput>) =>
      db.feedback.create({
        data: {
          userId: bob.id,
          organizationId: org.id,
          templateId: template.id,
          linkId: orgLink.id,
          visibility: "ORGANIZATION",
          status: "APPROVED",
          informsReviewsSnapshot: true,
          adminReadShownSnapshot: true,
          submitterId: ann.id,
          submitterNameSnapshot: "Ann Giver",
          fieldsData: { q: "listed" },
          ...data,
        },
      });

    await give({});
    await give({ submitterId: leaver.id, submitterNameSnapshot: "Lee Gone" });
    // Written before the org declared, private, an advice request, not approved, another org
    await give({ informsReviewsSnapshot: null, fieldsData: { q: "before" } });
    // Declared, but the giver's form never said admins can read it
    await give({ adminReadShownSnapshot: false, fieldsData: { q: "untold" } });
    await give({
      visibility: "PRIVATE",
      linkId: privateLink.id,
      fieldsData: { q: "private" },
    });
    await give({ feedbackType: "ADVICE", fieldsData: { q: "advice" } });
    await give({ status: "PENDING_MODERATION", fieldsData: { q: "pending" } });
    await give({ organizationId: otherOrg.id, fieldsData: { q: "other org" } });
    // Anonymous rows normally hold no giver; these do, to prove the query drops it
    await give({ visibility: "ANONYMOUS", fieldsData: { q: "anonymous" } });
    await give({
      visibility: "ANONYMOUS",
      linkId: privateLink.id,
      linkPrivateSnapshot: true,
      fieldsData: { q: "anonymous private" },
    });

    const named = await getOrgReadableFeedback(org.id, { anonymous: false });
    const anonymous = await getOrgReadableFeedback(org.id, { anonymous: true });
    if (!named.success || !anonymous.success) throw new Error("query failed");

    expect(named.data.total).toBe(2);
    expect(named.data.feedbacks.map(f => f.fieldsData)).toEqual([
      { q: "listed" },
      { q: "listed" },
    ]);
    expect(
      named.data.feedbacks.map(f => [f.giver?.name, f.giver?.isMember]).sort(),
    ).toEqual([
      ["Ann Giver", true],
      ["Lee Gone", false],
    ]);
    expect(named.data.feedbacks[0]?.period).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(named.data.feedbacks[0]?.recipient).toEqual({
      name: "bob",
      isMember: true,
    });

    expect(anonymous.data.total).toBe(1);
    const [row] = anonymous.data.feedbacks;
    expect(row?.fieldsData).toEqual({ q: "anonymous" });
    expect(row?.giver).toBeNull();
    expect(row?.period).toMatch(/^\d{4}-\d{2}$/);
    const serialized = JSON.stringify(anonymous.data);
    expect(serialized).not.toContain("Ann Giver");
    expect(serialized).not.toContain(ann.id);

    // A prop freezes whether its link was private, so the list outlives the
    // links: deleting them neither drops a prop nor lets a private one in
    const viaPrivate = await createFeedback({
      userId: bob.id,
      organizationId: org.id,
      templateId: template.id,
      linkId: privateLink.id,
      visibility: "ANONYMOUS",
      fieldsData: { q: "frozen" },
    });
    expect(viaPrivate.success && viaPrivate.data.linkPrivateSnapshot).toBe(
      true,
    );
    await db.feedbackLink.deleteMany({ where: { organizationId: org.id } });
    const after = await getOrgReadableFeedback(org.id, { anonymous: true });
    expect(
      after.success && after.data.feedbacks.map(f => f.fieldsData),
    ).toEqual([{ q: "anonymous" }]);

    // Anonymous props come out by month, then in an order unrelated to when
    // each was written: here, not the order they were created in
    const texts = Array.from({ length: 12 }, (_, i) => `anon ${i}`);
    for (const q of texts) {
      await give({ visibility: "ANONYMOUS", linkId: null, fieldsData: { q } });
    }
    const shuffled = await getOrgReadableFeedback(org.id, { anonymous: true });
    if (!shuffled.success) throw new Error("query failed");
    const listed = shuffled.data.feedbacks
      .map(f => (f.fieldsData as { q: string }).q)
      .filter(q => q.startsWith("anon "));
    expect([...listed].sort()).toEqual([...texts].sort());
    expect(listed).not.toEqual(texts);
    expect(listed).not.toEqual([...texts].reverse());
    // Nor an order anyone can compute from the ids alone: the hash is keyed
    const rows = await db.feedback.findMany({
      where: { organizationId: org.id, visibility: "ANONYMOUS" },
      select: { id: true, fieldsData: true },
    });
    const unkeyed = (id: bigint): string =>
      createHash("sha256").update(String(id)).digest("hex");
    const computable = rows
      .sort((a, b) => unkeyed(a.id).localeCompare(unkeyed(b.id)))
      .map(f => (f.fieldsData as { q: string }).q)
      .filter(q => q.startsWith("anon "));
    expect(listed).not.toEqual(computable);
  });

  it("lists for a lead only props to people on what they lead, whose giver was told", async () => {
    const org = await createOrganization();
    await db.organizationFeedbackSettings.create({
      data: {
        organizationId: org.id,
        propsInformReviews: true,
        leadsReadProjectFeedback: true,
      },
    });
    const template = await createTemplate();
    const [lead, dev, omar, giver] = await Promise.all(
      ["lead", "dev", "omar", "giver"].map(name => createUser(name)),
    );
    for (const user of [lead, dev, omar, giver]) {
      await addMember(user.id, org.id);
    }
    const group = async (
      name: string,
      data: { isProject: boolean; memberId: string; leadId?: string },
    ) => {
      const row = await createGroupRow(org.id, name);
      return db.group.update({
        where: { id: row.id },
        data: {
          isProject: data.isProject,
          users: { connect: { id: data.memberId } },
          ...(data.leadId && { admins: { create: { userId: data.leadId } } }),
        },
      });
    };
    const tidewater = await group("tidewater", {
      isProject: true,
      memberId: dev.id,
      leadId: lead.id,
    });
    const kestrel = await group("kestrel", {
      isProject: true,
      memberId: omar.id,
    });
    // Leading an internal team opens nothing: only clients and projects count
    await group("people", {
      isProject: false,
      memberId: omar.id,
      leadId: lead.id,
    });

    const led = await getLedProjects(org.id, lead.id);
    expect(led.success && led.data).toEqual([
      { id: tidewater.id, name: tidewater.name },
    ]);

    const give = (
      userId: string,
      q: string,
      data: { anonymous?: boolean; leadReadShown?: boolean } = {},
    ) =>
      createFeedback({
        userId,
        organizationId: org.id,
        templateId: template.id,
        submitterId: data.anonymous ? undefined : giver.id,
        visibility: data.anonymous ? "ANONYMOUS" : "ORGANIZATION",
        fieldsData: { q },
        informsReviewsShown: true,
        adminReadShown: true,
        leadReadShown: data.leadReadShown ?? true,
      });
    await give(dev.id, "told");
    await give(dev.id, "anonymous", { anonymous: true });
    await give(omar.id, "other project");
    // A form that never said leads can read it is refused, not listed
    const stale = await give(dev.id, "stale form", { leadReadShown: false });
    expect(stale.success).toBe(false);
    expect(stale.error).toContain("lead-read notice changed");
    // Written before the org opened feedback to leads: the admin's, not theirs
    await db.feedback.create({
      data: {
        userId: dev.id,
        organizationId: org.id,
        templateId: template.id,
        visibility: "ORGANIZATION",
        status: "APPROVED",
        informsReviewsSnapshot: true,
        adminReadShownSnapshot: true,
        recipientProjects: [tidewater.name],
        recipientProjectIds: [tidewater.id],
        submitterId: giver.id,
        fieldsData: { q: "before" },
      },
    });
    // Told, but only the name matches: another project called the same
    await db.feedback.create({
      data: {
        userId: omar.id,
        organizationId: org.id,
        templateId: template.id,
        visibility: "ORGANIZATION",
        status: "APPROVED",
        informsReviewsSnapshot: true,
        adminReadShownSnapshot: true,
        leadReadShownSnapshot: true,
        recipientProjects: [tidewater.name],
        recipientProjectIds: [kestrel.id],
        submitterId: giver.id,
        fieldsData: { q: "namesake" },
      },
    });

    const texts = async (
      options: Parameters<typeof getOrgReadableFeedback>[1],
    ) => {
      const result = await getOrgReadableFeedback(org.id, options);
      if (!result.success) throw new Error("query failed");
      return result.data.feedbacks
        .map(f => (f.fieldsData as { q: string }).q)
        .sort();
    };
    const mine = led.success ? led.data.map(g => g.id) : [];
    expect(await texts({ anonymous: false, lead: mine })).toEqual(["told"]);
    expect(await texts({ anonymous: true, lead: mine })).toEqual(["anonymous"]);
    expect(await texts({ anonymous: false })).toEqual([
      "before",
      "namesake",
      "other project",
      "told",
    ]);
    // The name filter cannot reach a project they do not lead, and leading
    // nothing reads nothing
    expect(
      await texts({ anonymous: false, lead: mine, project: kestrel.name }),
    ).toEqual([]);
    expect(await texts({ anonymous: false, lead: [] })).toEqual([]);
    expect(await texts({ anonymous: true, lead: [] })).toEqual([]);
  });

  it("offers a lead the projects of a client they lead and names frozen on their props", async () => {
    const org = await createOrganization();
    await db.organizationFeedbackSettings.create({
      data: {
        organizationId: org.id,
        propsInformReviews: true,
        leadsReadProjectFeedback: true,
      },
    });
    const template = await createTemplate();
    const [lead, dev, giver] = await Promise.all(
      ["lead", "dev", "giver"].map(name => createUser(name)),
    );
    for (const user of [lead, dev, giver]) {
      await addMember(user.id, org.id);
    }
    const clientRow = await createGroupRow(org.id, "client");
    const client = await db.group.update({
      where: { id: clientRow.id },
      data: { isProject: true, admins: { create: { userId: lead.id } } },
    });
    const projectRow = await createGroupRow(org.id, "app");
    const project = await db.group.update({
      where: { id: projectRow.id },
      data: {
        parent: { connect: { id: client.id } },
        users: { connect: { id: dev.id } },
      },
    });

    const given = await createFeedback({
      userId: dev.id,
      organizationId: org.id,
      templateId: template.id,
      submitterId: giver.id,
      visibility: "ORGANIZATION",
      fieldsData: { q: "told" },
      informsReviewsShown: true,
      adminReadShown: true,
      leadReadShown: true,
    });
    expect(given.success && given.data.recipientProjectIds.sort()).toEqual(
      [client.id, project.id].sort(),
    );
    // Renamed since: the old name still finds the props written under it
    await db.group.update({
      where: { id: project.id },
      data: { name: "renamed" },
    });
    // A prop the lead may not read lends no name
    await db.feedback.create({
      data: {
        userId: dev.id,
        organizationId: org.id,
        templateId: template.id,
        visibility: "ORGANIZATION",
        status: "APPROVED",
        informsReviewsSnapshot: true,
        adminReadShownSnapshot: true,
        recipientProjects: ["hidden"],
        recipientProjectIds: [client.id],
        submitterId: giver.id,
        fieldsData: { q: "before" },
      },
    });

    const led = await getLedProjects(org.id, lead.id);
    if (!led.success) throw new Error("query failed");
    const names = await getLeadFeedbackProjectNames(org.id, led.data);
    expect(names.success && names.data).toEqual(
      [client.name, project.name].sort((a, b) => a.localeCompare(b)),
    );
    // The child project's name filters inside the lead's scope
    const filtered = await getOrgReadableFeedback(org.id, {
      anonymous: false,
      lead: led.data.map(g => g.id),
      project: project.name,
    });
    expect(
      filtered.success && filtered.data.feedbacks.map(f => f.fieldsData),
    ).toEqual([{ q: "told" }]);
  });
});
