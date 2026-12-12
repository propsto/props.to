import {
  createAuditLog,
  getOrgReadableFeedback,
  verifyOrgAdminAccess,
} from "@propsto/data/repos";
import { toOrgFeedbackCsv } from "@/lib/org-feedback";
import { auth } from "@/server/auth.server";

// ponytail: one file of up to 5000 rows per list; page or stream it when an org outgrows that
// (until then a larger list is refused, never cut short)
const MAX_ROWS = 5000;

// The Feedback page as a CSV, under the same rules: owners and admins only,
// only while the org declares that props may inform reviews.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ orgSlug: string }> },
): Promise<Response> {
  const { orgSlug } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }
  const membership = await verifyOrgAdminAccess(session.user.id, orgSlug);
  const org = membership.success ? membership.data?.organization : null;
  // Same answer for "not an admin" and "page is off": nothing to download
  if (!org || org.feedbackSettings?.propsInformReviews !== true) {
    return new Response("Not found", { status: 404 });
  }

  // The page's client or project filter carries over to the file
  const project = new URL(request.url).searchParams.get("project") || undefined;
  const [named, anonymous] = await Promise.all([
    getOrgReadableFeedback(org.id, {
      anonymous: false,
      project,
      take: MAX_ROWS,
    }),
    getOrgReadableFeedback(org.id, {
      anonymous: true,
      project,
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
    actorId: session.user.id,
    action: "FEEDBACK_READ",
    resourceType: "feedback",
    details: { export: true, rows: rows.length, ...(project && { project }) },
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
