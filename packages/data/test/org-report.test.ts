import { describe, expect, it } from "vitest";
import { db } from "../db";
import { getDistributionReport } from "../repos/org-report";
import {
  addMember,
  createGroupRow,
  createOrganization,
  createTemplate,
  createUser,
} from "./fixtures";

const DAY = 24 * 60 * 60 * 1000;

describe("getDistributionReport", () => {
  it("counts members without approved props by group and level, and lists untagged values", async () => {
    const org = await createOrganization();
    const template = await createTemplate();
    const level = await db.orgLevel.create({
      data: { name: "Senior", organizationId: org.id },
    });
    const archivedLevel = await db.orgLevel.create({
      data: { name: "Old", organizationId: org.id, archivedAt: new Date() },
    });
    const tagged = await db.orgValue.create({
      data: { name: "Candor", organizationId: org.id },
    });
    const untagged = await db.orgValue.create({
      data: { name: "Craft", order: 1, organizationId: org.id },
    });
    await db.orgValue.create({
      data: { name: "Retired", organizationId: org.id, archivedAt: new Date() },
    });

    const [ann, bob, cat, dan] = await Promise.all(
      ["ann", "bob", "cat", "dan"].map(name => createUser(name)),
    );
    const leaver = await createUser("leaver");
    await addMember(ann.id, org.id);
    await addMember(bob.id, org.id);
    await addMember(cat.id, org.id);
    await addMember(dan.id, org.id);
    await db.organizationMember.updateMany({
      where: { organizationId: org.id, userId: { in: [ann.id, bob.id] } },
      data: { levelId: level.id },
    });
    await db.organizationMember.updateMany({
      where: { organizationId: org.id, userId: dan.id },
      data: { levelId: archivedLevel.id },
    });

    // The group still lists someone who left the org
    const group = await createGroupRow(org.id);
    await db.group.update({
      where: { id: group.id },
      data: {
        users: { connect: [ann, cat, leaver].map(u => ({ id: u.id })) },
      },
    });

    const since = new Date(Date.now() - 30 * DAY);
    const base = { templateId: template.id, organizationId: org.id };
    // ann: an approved, recent prop tagged Candor
    await db.feedback.create({
      data: {
        ...base,
        userId: ann.id,
        values: { create: { valueId: tagged.id } },
      },
    });
    // bob: only a pending prop, an old prop and one in another org
    await db.feedback.create({
      data: {
        ...base,
        userId: bob.id,
        status: "PENDING_MODERATION",
        values: { create: { valueId: untagged.id } },
      },
    });
    await db.feedback.create({
      data: {
        ...base,
        userId: bob.id,
        createdAt: new Date(Date.now() - 60 * DAY),
      },
    });
    const other = await createOrganization("other");
    await db.feedback.create({
      data: {
        templateId: template.id,
        organizationId: other.id,
        userId: bob.id,
      },
    });

    // A team prop reaches no one's record, so its tag does not count
    await db.feedback.create({
      data: {
        ...base,
        groupId: group.id,
        values: { create: { valueId: untagged.id } },
      },
    });

    const result = await getDistributionReport(org.id, since);
    if (!result.success) throw new Error(result.error);
    const report = result.data;

    expect(report.total).toEqual({ members: 4, withoutProps: 3 });
    expect(report.groups).toEqual([
      { id: group.id, name: group.name, members: 2, withoutProps: 1 },
    ]);
    expect(report.levels).toEqual([
      { id: level.id, name: "Senior", members: 2, withoutProps: 1 },
      { id: null, name: "No level", members: 2, withoutProps: 2 },
    ]);
    expect(report.untaggedValues).toEqual([{ id: untagged.id, name: "Craft" }]);
    expect(report.activeValues).toBe(2);
  });
});
