import { notFound, redirect } from "next/navigation";
import { constServer } from "@propsto/constants/server";
import { getLeadFeedbackProjectNames } from "@propsto/data/repos";
import { OrgFeedbackView } from "@/app/_components/org-feedback-view";
import { auth } from "@/server/auth.server";
import { getLeadFeedbackAccess } from "@/server/lead-feedback-access";

// What a lead may read: feedback to the people on the clients and projects
// they lead, under the admin Feedback page's rules and nothing wider. Open only
// while the org lets leads read it, and only for props whose giver was told.
export default async function LeadFeedback({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ view?: string; page?: string; project?: string }>;
}): Promise<React.ReactNode> {
  const { orgSlug } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    redirect(constServer.AUTH_URL);
  }
  const access = await getLeadFeedbackAccess(session.user.id, orgSlug);
  if (!access) {
    notFound();
  }
  const { org, led } = access;
  // Two led projects may share a name: one choice in the filter
  const names = [...new Set(led.map(group => group.name))];
  // The filter also offers a led client's projects and names frozen on props
  const choices = await getLeadFeedbackProjectNames(org.id, led);

  return (
    <div className="p-6">
      <OrgFeedbackView
        org={org}
        userId={session.user.id}
        basePath={`/org/${orgSlug}/feedback`}
        query={await searchParams}
        title="Feedback to your clients and projects"
        intro={
          <>
            Feedback to people on {names.join(", ")}, given through {org.name}
            &apos;s links by givers whose form said the leads of their clients
            and projects can read it. Private feedback, advice requests and
            feedback from before that notice are not listed. Opening this page
            is written to the audit log.
          </>
        }
        projects={choices.success ? choices.data : names}
        lead={led.map(group => group.id)}
      />
    </div>
  );
}
