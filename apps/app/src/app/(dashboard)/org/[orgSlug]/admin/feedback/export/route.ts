import { verifyOrgAdminAccess } from "@propsto/data/repos";
import { auth } from "@/server/auth.server";
import { orgFeedbackCsv } from "@/server/org-feedback-export";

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
  return orgFeedbackCsv({
    org,
    orgSlug,
    userId: session.user.id,
    project: new URL(request.url).searchParams.get("project") || undefined,
  });
}
