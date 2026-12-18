import { auth } from "@/server/auth.server";
import { requireOrgAdmin } from "@/server/require-org-admin";
import { getOrganizationBySlugWithSettings } from "@propsto/data/repos";
import { notFound } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@propsto/ui/atoms/card";
import { Label } from "@propsto/ui/atoms/label";
import { Input } from "@propsto/ui/atoms/input";
import { Badge } from "@propsto/ui/atoms/badge";
import { MemberSettingsForm } from "./member-settings-form";
import { MembershipSettingsForm } from "./membership-settings-form";
import { OrgSlugForm } from "./org-slug-form";
import { FeedbackSettingsForm } from "./feedback-settings-form";

interface SettingsPageProps {
  params: Promise<{ orgSlug: string }>;
}

export default async function OrgAdminSettings({
  params,
}: SettingsPageProps): Promise<React.ReactNode> {
  const { orgSlug } = await params;
  // Page-level guard: the layout's notFound does not stop this page from rendering data.
  await requireOrgAdmin(orgSlug);
  const session = await auth();

  if (!session?.user?.id) {
    return notFound();
  }

  // Get organization with settings
  const orgResult = await getOrganizationBySlugWithSettings(orgSlug);
  if (!orgResult.success || !orgResult.data) {
    return notFound();
  }
  const org = orgResult.data;

  // Check if user is OWNER
  const membership = session.user.organizations?.find(
    m => m.organizationSlug === orgSlug,
  );
  const isOwner = membership?.role === "OWNER";

  // Default settings if none exist
  const memberSettings = {
    allowExternalFeedback:
      org.defaultUserSettings?.allowExternalFeedback ?? false,
  } as const;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Settings</h2>
        <p className="text-sm text-muted-foreground">
          Configure organization settings and preferences
        </p>
      </div>

      <div className="grid gap-6">
        {/* General Settings */}
        <Card>
          <CardHeader>
            <CardTitle>General</CardTitle>
            <CardDescription>Basic organization information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Organization Name</Label>
              <Input value={org.name} disabled />
            </div>
            {org.hostedDomain && (
              <div className="space-y-2">
                <Label>Google Workspace Domain</Label>
                <div className="flex items-center gap-2">
                  <Input value={org.hostedDomain} disabled />
                  <Badge variant="secondary">Verified</Badge>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Organization URL */}
        <OrgSlugForm
          currentSlug={org.slug.slug}
          orgName={org.name}
          isOwner={isOwner}
        />

        {/* Member Settings - Editable */}
        <MemberSettingsForm
          orgSlug={orgSlug}
          defaultSettings={memberSettings}
        />

        {/* Membership - domain auto-join (Workspace orgs) and conversations */}
        {/* Remount when the stored switches change, so the controls and the
            change baseline follow what another admin saved */}
        <MembershipSettingsForm
          key={`${org.organizationSettings?.autoJoinByDomain ?? false}-${org.organizationSettings?.enableConversations ?? true}`}
          orgSlug={orgSlug}
          hostedDomain={org.hostedDomain}
          defaultSettings={{
            autoJoinByDomain:
              org.organizationSettings?.autoJoinByDomain ?? false,
            enableConversations:
              org.organizationSettings?.enableConversations ?? true,
          }}
        />

        {/* Feedback Settings - Editable */}
        <FeedbackSettingsForm
          orgSlug={orgSlug}
          defaultSettings={{
            allowAnonymousFeedback:
              org.feedbackSettings?.allowAnonymousFeedback ?? false,
            enableFeedbackModeration:
              org.feedbackSettings?.enableFeedbackModeration ?? true,
            autoApproveInternalFeedback:
              org.feedbackSettings?.autoApproveInternalFeedback ?? true,
            allowMemberFormCreation:
              org.feedbackSettings?.allowMemberFormCreation ?? true,
            // Null = not declared
            propsInformReviews:
              org.feedbackSettings?.propsInformReviews === true
                ? "yes"
                : org.feedbackSettings?.propsInformReviews === false
                  ? "no"
                  : "undeclared",
            leadsReadProjectFeedback:
              org.feedbackSettings?.leadsReadProjectFeedback ?? false,
          }}
        />
      </div>
    </div>
  );
}
