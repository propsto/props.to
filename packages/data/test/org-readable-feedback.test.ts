import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { db } from "../db";
import { createFeedback, getOrgReadableFeedback } from "../repos/feedback";
import {
  addMember,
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
});
