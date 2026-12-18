import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { Plus, Settings } from "lucide-react";
import { OrgLogo } from "@/app/_components/org-logo";
import {
  getAvailableManagedLinks,
  getLastGivenAt,
  getLedMembers,
  getMemberLevel,
  getMembershipByOrgSlug,
  getOrganizationTemplates,
  getUserFeedbackLinks,
} from "@propsto/data/repos";
import { constServer } from "@propsto/constants/server";
import { Badge } from "@propsto/ui/atoms/badge";
import { Button } from "@propsto/ui/atoms/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@propsto/ui/atoms/card";
import { LinkList } from "@/app/_components/link-list";
import { auth } from "@/server/auth.server";
import { getOrgLayers } from "@/lib/org-layers";
import { getLeadFeedbackAccess } from "@/server/lead-feedback-access";

interface OrgLandingPageProps {
  params: Promise<{ orgSlug: string }>;
}

// Member landing page: what the org offers this member and their own links in it.
// Any role may open it; non-members (including removed members) get 404.
export default async function OrgLandingPage({
  params,
}: OrgLandingPageProps): Promise<React.ReactNode> {
  const { orgSlug } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    redirect(constServer.AUTH_URL);
  }
  const userId = session.user.id;

  const membership = await getMembershipByOrgSlug(userId, orgSlug);
  if (!membership.success || !membership.data) {
    notFound();
  }
  const { organization: org, role } = membership.data;
  const isAdmin = role === "OWNER" || role === "ADMIN";

  // Only the level and led-member reads wait for the layer lookup
  const layered = getOrgLayers(org.id).then(layers =>
    Promise.all([
      layers.levels ? getMemberLevel(org.id, userId) : null,
      layers.conversations
        ? getLedMembers(org.id, userId).then(async led => {
            if (!led.success || led.data.length === 0)
              return { led, lastGiven: null };
            const lastGiven = await getLastGivenAt(
              userId,
              org.id,
              led.data.map(p => p.id),
            );
            return { led, lastGiven };
          })
        : null,
    ]),
  );
  const [
    linksResult,
    managedResult,
    templatesResult,
    [levelResult, ledResult],
    leadFeedback,
  ] = await Promise.all([
    getUserFeedbackLinks(userId, { organizationId: org.id, take: 50 }),
    getAvailableManagedLinks(userId, org.id),
    getOrganizationTemplates(org.id),
    layered,
    getLeadFeedbackAccess(userId, orgSlug),
  ]);
  const links = linksResult.success ? linksResult.data.links : [];
  const managed = managedResult.success ? managedResult.data.available : [];
  const templates = templatesResult.success ? templatesResult.data : [];
  // The levels layer: no level assigned, no rubric card
  const level = levelResult?.success ? levelResult.data : null;
  // The conversations layer: group admins see the people they lead
  const led = ledResult?.led.success ? ledResult.led.data : [];
  // When this lead last gave each led member props (only their own props).
  // A failed lookup shows no nudge rather than an empty history.
  const lastGiven = ledResult?.lastGiven?.success
    ? ledResult.lastGiven.data
    : null;

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <OrgLogo
            name={org.name}
            hostedDomain={org.hostedDomain}
            className="size-10"
          />
          <div>
            <h1 className="text-2xl font-semibold">{org.name}</h1>
            <Badge variant="secondary">{role.toLowerCase()}</Badge>
          </div>
        </div>
        <div className="flex gap-2">
          {isAdmin ? (
            <Button asChild variant="outline">
              <Link href={`/org/${orgSlug}/admin`}>
                <Settings className="mr-2 size-4" />
                Admin
              </Link>
            </Button>
          ) : null}
          {leadFeedback ? (
            <Button asChild variant="outline">
              <Link href={`/org/${orgSlug}/feedback`}>
                Feedback to your projects
              </Link>
            </Button>
          ) : null}
          <Button asChild>
            <Link href="/links/new">
              <Plus className="mr-2 size-4" />
              Create Link
            </Link>
          </Button>
        </div>
      </div>

      {level ? (
        <Card>
          <CardHeader>
            <CardTitle>Your level: {level.name}</CardTitle>
            {level.summary ? (
              <CardDescription>{level.summary}</CardDescription>
            ) : null}
          </CardHeader>
          {level.rubric.length > 0 ? (
            <CardContent>
              <dl className="space-y-3">
                {level.rubric.map((section, index) => (
                  <div key={index}>
                    <dt className="font-medium">{section.title}</dt>
                    <dd className="whitespace-pre-line text-sm text-muted-foreground">
                      {section.body}
                    </dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          ) : null}
        </Card>
      ) : null}

      {led.length > 0 ? (
        <Card data-testid="led-members">
          <CardHeader>
            <CardTitle>People you lead</CardTitle>
            <CardDescription>
              Members of the groups you administer. Conversations are separate
              from props: open one to record a conversation step.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {led.map(person => {
                const orgProfileSlug = person.organizationSlugs[0]?.slug;
                return (
                  <li
                    key={person.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-medium">
                        {`${person.firstName ?? ""} ${person.lastName ?? ""}`.trim() ||
                          person.email}
                      </span>
                      {lastGiven ? (
                        <p
                          className="text-sm text-muted-foreground"
                          data-testid="lead-nudge"
                        >
                          {leadNudge(person, lastGiven[person.id])}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex gap-2">
                      {orgProfileSlug ? (
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/${orgSlug}/${orgProfileSlug}`}>
                            Give props
                          </Link>
                        </Button>
                      ) : null}
                      <Button asChild size="sm" variant="outline">
                        <Link
                          href={`/org/${orgSlug}/people/${person.slug.slug}/conversations`}
                        >
                          Conversations
                        </Link>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <section>
        <h2 className="mb-4 text-lg font-medium">
          Your links in {org.name} ({links.length})
        </h2>
        {links.length > 0 ? (
          <LinkList links={links} />
        ) : (
          <p className="text-sm text-muted-foreground">
            You have no links in this organization yet.
          </p>
        )}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Managed links</CardTitle>
          <CardDescription>
            Links your organization set up for you to adopt
          </CardDescription>
        </CardHeader>
        <CardContent>
          {managed.length > 0 ? (
            <ul className="space-y-2">
              {managed.map(link => (
                <li
                  key={link.id}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="font-medium">{link.name}</span>
                  <Button asChild size="sm" variant="outline">
                    <Link href="/links">Adopt</Link>
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nothing to adopt right now.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Organization templates</CardTitle>
          <CardDescription>
            Available when you create a link for {org.name}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {templates.length > 0 ? (
            <ul className="space-y-1">
              {templates.map(template => (
                <li key={template.id}>{template.name}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              This organization has no templates yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// A lead's prompt for one led member, built only from props the lead gave
function leadNudge(
  person: { firstName: string | null; email: string },
  lastGivenAt: Date | undefined,
): string {
  const name = person.firstName ?? person.email.split("@")[0];
  if (!lastGivenAt) {
    return `You have not given ${name} props yet. What did they do this week that helped?`;
  }
  const ago = formatDistanceToNow(lastGivenAt);
  const days = (Date.now() - lastGivenAt.getTime()) / 86400000;
  if (days >= 30) {
    return `You last gave ${name} props ${ago} ago. What have they done since that helped?`;
  }
  return `You gave ${name} props ${ago} ago.`;
}
