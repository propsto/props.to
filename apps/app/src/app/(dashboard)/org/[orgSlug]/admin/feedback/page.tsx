import Link from "next/link";
import {
  getOrganizationFeedbackSettingsData,
  getOrgProjectNames,
} from "@propsto/data/repos";
import { Button } from "@propsto/ui/atoms/button";
import { Card, CardContent } from "@propsto/ui/atoms/card";
import { OrgFeedbackView } from "@/app/_components/org-feedback-view";
import { requireOrgAdmin } from "@/server/require-org-admin";

// What was given through the org's links, for owners and admins: who gave what
// to whom. Open only while the org declares that props may inform reviews, and
// only for props written under that declaration.
export default async function OrgAdminFeedback({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ view?: string; page?: string; project?: string }>;
}): Promise<React.ReactNode> {
  const { orgSlug } = await params;
  // Page-level guard: the layout's notFound does not stop this page from rendering data.
  const { org, userId } = await requireOrgAdmin(orgSlug);
  const query = await searchParams;

  const settings = await getOrganizationFeedbackSettingsData(org.id);
  if (!settings.success || settings.data?.propsInformReviews !== true) {
    return (
      <div className="space-y-6">
        <h2 className="text-lg font-semibold">Feedback</h2>
        <Card data-testid="org-feedback-off">
          <CardContent className="space-y-3 pt-6 text-sm">
            <p>
              Admins cannot read feedback given through {org.name}&apos;s links.
            </p>
            <p className="text-muted-foreground">
              This page opens when the organization declares that props may
              inform performance reviews. From then on everyone writing through
              your links is told that admins can read it, and only feedback
              written after that appears here.
            </p>
            <Button asChild variant="outline" size="sm">
              <Link href={`/org/${orgSlug}/admin/settings`}>Open settings</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const projectNames = await getOrgProjectNames(org.id);
  return (
    <OrgFeedbackView
      org={org}
      userId={userId}
      basePath={`/org/${orgSlug}/admin/feedback`}
      query={query}
      title="Feedback"
      intro={
        <>
          Feedback to people, given through {org.name}&apos;s links by givers
          whose form said admins can read it. Private feedback, advice requests
          and feedback from before that notice are not listed. Opening this page
          is written to the audit log.
        </>
      }
      projects={projectNames.success ? projectNames.data : []}
    />
  );
}
