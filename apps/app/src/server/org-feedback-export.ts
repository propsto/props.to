import { createAuditLog, getOrgReadableFeedback } from "@propsto/data/repos";
import { toOrgFeedbackCsv } from "@/lib/org-feedback";

// ponytail: one file of up to 5000 rows per list; page or stream it when an org outgrows that
// (until then a larger list is refused, never cut short)
const MAX_ROWS = 5000;

// The Feedback list as a CSV, for a reader the caller has already checked: an
// owner or admin, or a lead (`lead` = ids of the clients and projects they lead).
export async function orgFeedbackCsv({
  org,
  orgSlug,
  userId,
  project,
  lead,
}: {
  org: { id: string };
  orgSlug: string;
  userId: string;
  // The page's client or project filter carries over to the file
  project?: string;
  lead?: string[];
}): Promise<Response> {
  const [named, anonymous] = await Promise.all([
    getOrgReadableFeedback(org.id, {
      anonymous: false,
      project,
      lead,
      take: MAX_ROWS,
    }),
    getOrgReadableFeedback(org.id, {
      anonymous: true,
      project,
      lead,
      take: MAX_ROWS,
    }),
  ]);
  if (!named.success || !anonymous.success) {
    return new Response("Could not build the export", { status: 500 });
  }
  // A file missing rows would pass for the whole record
  if (named.data.total > MAX_ROWS || anonymous.data.total > MAX_ROWS) {
    return new Response(
      `More than ${MAX_ROWS} props in one list: filter by a client or project to download them.`,
      { status: 413 },
    );
  }
  // Named rows first, anonymous rows after: never interleaved by time
  const rows = [...named.data.feedbacks, ...anonymous.data.feedbacks];

  const audited = await createAuditLog({
    organizationId: org.id,
    actorId: userId,
    action: "FEEDBACK_READ",
    resourceType: "feedback",
    details: {
      export: true,
      rows: rows.length,
      ...(project && { project }),
      ...(lead && { lead: true }),
    },
  });
  // No record, no file
  if (!audited.success) {
    return new Response("Could not record the export", { status: 500 });
  }

  return new Response(toOrgFeedbackCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="feedback-${orgSlug}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
