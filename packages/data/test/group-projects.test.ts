import { describe, expect, it } from "vitest";
import { db } from "../db";
import { createFeedback, getOrgReadableFeedback } from "../repos/feedback";
import {
  getGroupForPublicPage,
  getOrgClients,
  getOrgMembersOutsideProjects,
  getRecipientProjectStanding,
} from "../repos/group";
import {
  addMember,
  createGroupRow,
  createOrganization,
  createTemplate,
  createUser,
} from "./fixtures";

const join = (groupId: string, userId: string) =>
  db.group.update({
    where: { id: groupId },
    data: { users: { connect: { id: userId } } },
  });

describe("client and project groups", () => {
  it("lists a client's project members on the client page, each person once, hidden projects left out", async () => {
    const org = await createOrganization();
    const [lead, dev, secret] = await Promise.all(
      ["lead", "dev", "secret"].map(name => createUser(name)),
    );
    const client = await createGroupRow(org.id, "client");
    const project = await createGroupRow(org.id, "project");
    const hidden = await createGroupRow(org.id, "hidden");
    await db.group.update({
      where: { id: client.id },
      data: { isProject: true, visibility: "PUBLIC" },
    });
    await db.group.update({
      where: { id: project.id },
      data: { parentGroupId: client.id, visibility: "PUBLIC" },
    });
    await db.group.update({
      where: { id: hidden.id },
      data: { parentGroupId: client.id, visibility: "PRIVATE" },
    });
    await join(client.id, lead.id);
    await join(project.id, lead.id);
    await join(project.id, dev.id);
    await join(hidden.id, secret.id);

    const page = (await getGroupForPublicPage(client.id)).data;
    expect(page?.users.map(u => u.firstName).sort()).toEqual(["dev", "lead"]);
    // Each person carries the projects they are on
    expect(page?.users.find(u => u.firstName === "dev")?.projects).toEqual([
      project.name,
    ]);
    expect(page?.isProject).toBe(true);
    // The project follows its client's mark
    expect(page?.children).toMatchObject([{ isProject: true, memberCount: 2 }]);
    expect((await getGroupForPublicPage(project.id)).data?.isProject).toBe(
      true,
    );
  });

  it("lists members on no client or project group, minus the ones already shown", async () => {
    const org = await createOrganization();
    const otherOrg = await createOrganization("other");
    const names = ["onclient", "onproject", "onteam", "nogroup", "shown"];
    const [onClient, onProject, onTeam, noGroup, shown, outsider] =
      await Promise.all([...names, "outsider"].map(name => createUser(name)));
    await Promise.all(
      [onClient, onProject, onTeam, noGroup, shown].map(u =>
        addMember(u.id, org.id),
      ),
    );
    await addMember(outsider.id, otherOrg.id);

    const client = await createGroupRow(org.id, "client");
    const project = await createGroupRow(org.id, "project");
    const team = await createGroupRow(org.id, "team");
    await db.group.update({
      where: { id: client.id },
      data: { isProject: true },
    });
    // Not marked itself: it counts through its client
    await db.group.update({
      where: { id: project.id },
      data: { parentGroupId: client.id },
    });
    await join(client.id, onClient.id);
    await join(project.id, onProject.id);
    // An internal team is not client work
    await join(team.id, onTeam.id);

    const result = await getOrgMembersOutsideProjects(org.id, [shown.id]);
    if (!result.success) throw new Error("query failed");
    expect(result.data.map(u => u.firstName)).toEqual(["nogroup", "onteam"]);
  });

  it("opens a client's people to outside feedback, lists it on the org page, and stops both when closed", async () => {
    const org = await createOrganization();
    const dev = await createUser("dev");
    await addMember(dev.id, org.id);
    const client = await createGroupRow(org.id, "client");
    const project = await createGroupRow(org.id, "project");
    await db.group.update({
      where: { id: client.id },
      data: { isProject: true, allowExternalFeedback: true },
    });
    await db.group.update({
      where: { id: project.id },
      data: { parentGroupId: client.id },
    });
    await join(project.id, dev.id);

    const person = { userId: dev.id };
    const team = { groupId: project.id };
    expect((await getRecipientProjectStanding(org.id, person)).data).toEqual({
      isProject: true,
      closed: false,
      allowExternalFeedback: true,
    });
    // ORGANIZATION visibility: members see the client listed, outsiders do not
    expect((await getOrgClients(org.id, true)).data).toMatchObject([
      { name: client.name, projectCount: 1 },
    ]);
    expect((await getOrgClients(org.id, false)).data).toEqual([]);

    // Closing the client closes its project: no outside feedback, not a
    // project of the person any more, and the team link's group is closed
    await db.group.update({
      where: { id: client.id },
      data: { closedAt: new Date() },
    });
    expect((await getRecipientProjectStanding(org.id, person)).data).toEqual({
      isProject: false,
      closed: false,
      allowExternalFeedback: false,
    });
    expect((await getRecipientProjectStanding(org.id, team)).data?.closed).toBe(
      true,
    );
    expect((await getOrgClients(org.id, true)).data).toEqual([]);
    // Someone only on closed work shows under "Also at"
    expect(
      (await getOrgMembersOutsideProjects(org.id)).data?.map(u => u.firstName),
    ).toEqual(["dev"]);
    // Unless they opted out of a public profile
    await db.userPrivacySettings.create({
      data: { userId: dev.id, profileVisibility: "ORGANIZATION" },
    });
    expect((await getOrgMembersOutsideProjects(org.id)).data).toEqual([]);
  });

  it("freezes the recipient's client and project on a prop and filters the admin's list by them", async () => {
    const org = await createOrganization();
    const template = await createTemplate();
    const [dev, hr, giver] = await Promise.all(
      ["dev", "hr", "giver"].map(name => createUser(name)),
    );
    await Promise.all([dev, hr, giver].map(u => addMember(u.id, org.id)));
    await db.organizationFeedbackSettings.create({
      data: { organizationId: org.id, propsInformReviews: true },
    });
    const client = await createGroupRow(org.id, "client");
    const project = await createGroupRow(org.id, "project");
    await db.group.update({
      where: { id: client.id },
      data: { isProject: true },
    });
    await db.group.update({
      where: { id: project.id },
      data: { parentGroupId: client.id },
    });
    await join(project.id, dev.id);

    for (const userId of [dev.id, hr.id]) {
      await createFeedback({
        userId,
        organizationId: org.id,
        templateId: template.id,
        submitterId: giver.id,
        visibility: "ORGANIZATION",
        adminReadShown: true,
      });
    }
    // Moving on later does not rewrite the prop
    await db.group.update({
      where: { id: project.id },
      data: { users: { disconnect: { id: dev.id } } },
    });

    const all = await getOrgReadableFeedback(org.id, { anonymous: false });
    expect(all.data?.total).toBe(2);
    const filtered = await getOrgReadableFeedback(org.id, {
      anonymous: false,
      project: client.name,
    });
    expect(filtered.data?.feedbacks).toMatchObject([
      { recipient: { name: "dev" }, projects: [client.name, project.name] },
    ]);
  });
});
