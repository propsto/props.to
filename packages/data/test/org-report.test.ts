import { describe, expect, it } from "vitest";
import { db } from "../db";
import {
  getDistributionReport,
  getOrgActivityReport,
  median,
} from "../repos/org-report";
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

describe("median", () => {
  it("takes the middle value, or the mean of the two middle values", () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe("getOrgActivityReport", () => {
  it("counts recent givers and withholds medians based on fewer than 5 people", async () => {
    const org = await createOrganization();
    const template = await createTemplate();
    const users = await Promise.all(
      ["ann", "bob", "cat", "dan", "eve", "fay"].map(name => createUser(name)),
    );
    for (const user of users) await addMember(user.id, org.id);
    const [ann, bob, cat, dan, eve, fay] = users;
    const joined = new Date(Date.now() - 100 * DAY);
    await db.organizationMember.updateMany({
      where: { organizationId: org.id },
      data: { joinedAt: joined },
    });

    const base = { templateId: template.id, organizationId: org.id };
    const at = (daysAgo: number): Date => new Date(Date.now() - daysAgo * DAY);
    // ann gave recently; her first prop came 10 days after joining
    await db.feedback.create({
      data: { ...base, submitterId: ann.id, userId: bob.id, createdAt: at(90) },
    });
    await db.feedback.create({
      data: { ...base, submitterId: ann.id, userId: cat.id, createdAt: at(5) },
    });
    // bob gave only long ago
    await db.feedback.create({
      data: { ...base, submitterId: bob.id, userId: cat.id, createdAt: at(60) },
    });
    // Not counted: pending, anonymous, other org, team-only
    const group = await createGroupRow(org.id);
    await db.feedback.create({
      data: { ...base, submitterId: dan.id, groupId: group.id },
    });
    await db.feedback.create({
      data: {
        ...base,
        submitterId: dan.id,
        userId: eve.id,
        status: "PENDING_MODERATION",
      },
    });
    await db.feedback.create({ data: { ...base, userId: fay.id } });
    const other = await createOrganization("other");
    await db.feedback.create({
      data: {
        templateId: template.id,
        organizationId: other.id,
        submitterId: eve.id,
        userId: fay.id,
      },
    });

    const result = await getOrgActivityReport(org.id);
    if (!result.success) throw new Error(result.error);
    expect(result.data).toEqual({
      givers30: { gave: 1, members: 6 },
      daysToFirstGiven: { median: null, basedOn: 2 },
      giversPerRecipient90: { median: null, basedOn: 1 },
    });

    // More givers and recipients take both medians past 5 people
    for (const giver of [dan, eve, fay]) {
      await db.feedback.create({
        data: {
          ...base,
          submitterId: giver.id,
          userId: cat.id,
          createdAt: at(20),
        },
      });
    }
    await db.feedback.create({
      data: { ...base, submitterId: cat.id, userId: dan.id, createdAt: at(10) },
    });
    await db.feedback.create({
      data: { ...base, submitterId: cat.id, userId: eve.id, createdAt: at(10) },
    });
    await db.feedback.create({
      data: { ...base, submitterId: cat.id, userId: fay.id, createdAt: at(10) },
    });
    await db.feedback.create({
      data: { ...base, submitterId: cat.id, userId: bob.id, createdAt: at(10) },
    });

    const again = await getOrgActivityReport(org.id);
    if (!again.success) throw new Error(again.error);
    // First props: ann 10, bob 40, cat 90, dan/eve/fay 80 days after joining
    expect(again.data.daysToFirstGiven).toEqual({ median: 80, basedOn: 6 });
    // Givers per recipient: cat 5 (ann, bob, dan, eve, fay), bob 1 (ann's
    // prop 90 days ago is outside the window), dan 1, eve 1, fay 1
    expect(again.data.giversPerRecipient90).toEqual({ median: 1, basedOn: 5 });
  });
});
