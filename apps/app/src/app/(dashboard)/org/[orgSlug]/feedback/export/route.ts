import { auth } from "@/server/auth.server";
import { getLeadFeedbackAccess } from "@/server/lead-feedback-access";
import { orgFeedbackCsv } from "@/server/org-feedback-export";

// A lead's Feedback page as a CSV, under the same rules as the page
export async function GET(
  request: Request,
  { params }: { params: Promise<{ orgSlug: string }> },
): Promise<Response> {
  const { orgSlug } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }
  const access = await getLeadFeedbackAccess(session.user.id, orgSlug);
  if (!access) {
    return new Response("Not found", { status: 404 });
  }
  return orgFeedbackCsv({
    org: access.org,
    orgSlug,
    userId: session.user.id,
    project: new URL(request.url).searchParams.get("project") || undefined,
    lead: access.led.map(group => group.id),
  });
}
