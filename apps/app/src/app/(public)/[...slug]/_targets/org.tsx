import { loadOr, mustLoad } from "@/lib/repo-result";
import { notFound } from "next/navigation";
import {
  getOrganizationById,
  getOrganizationFeedbackLinks,
  getOrgClients,
} from "@propsto/data/repos";
import { auth } from "@/server/auth.server";
import { getFeedbackPolicy } from "@/lib/feedback-policy";
import { publicLinkPath } from "@/lib/public-link-path";

export async function orgPage({
  organizationId,
}: {
  organizationId: string;
}): Promise<React.ReactNode> {
  const session = await auth();
  const [orgResult, policy] = await Promise.all([
    getOrganizationById(organizationId),
    // The org page is not a link: the org-wide policy, no recipient
    getFeedbackPolicy({ organizationId, userId: null }, session?.user?.id),
  ]);
  if (!orgResult.success || !orgResult.data) {
    notFound();
  }

  // Don't hand outsiders the staff directory when they can't give feedback anyway
  const listLinks = policy.enabled && (!policy.membersOnly || policy.isMember);

  // ponytail: first 50 links, add paging when an org lists more
  const linksResult = listLinks
    ? await getOrganizationFeedbackLinks(organizationId, {
        publicOnly: true,
        take: 50,
      })
    : null;

  // Removed members' links are deactivated, so publicOnly leaves current members'
  const links = (linksResult ? mustLoad(linksResult).links : []).map(link => ({
    ...link,
    owner: [link.user?.firstName, link.user?.lastName]
      .filter(Boolean)
      .join(" "),
    href: publicLinkPath(link),
  }));

  // Clients are groups: each one's own visibility decides who sees it listed
  const clientsResult = await getOrgClients(organizationId, policy.isMember);
  const clients = loadOr(clientsResult, []);
  const orgSlug = orgResult.data.slug.slug;

  return (
    <div className="max-w-2xl mx-auto">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold">{orgResult.data.name}</h1>
      </div>
      {clients.length > 0 && (
        <div className="mb-8" data-testid="org-clients">
          <h2 className="text-lg font-semibold mb-4">Clients</h2>
          <div className="grid gap-4">
            {clients.map(client => (
              <a
                key={client.id}
                href={`/${orgSlug}/${client.slug}`}
                className="block p-4 border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-medium">{client.name}</h3>
                    {client.description && (
                      <p className="text-sm text-muted-foreground">
                        {client.description}
                      </p>
                    )}
                  </div>
                  {client.projectCount > 0 && (
                    <span className="text-sm text-muted-foreground whitespace-nowrap">
                      {client.projectCount} project
                      {client.projectCount !== 1 ? "s" : ""}
                    </span>
                  )}
                </div>
              </a>
            ))}
          </div>
        </div>
      )}
      {links.length > 0 ? (
        <div>
          <h2 className="text-lg font-semibold mb-4">Feedback Links</h2>
          <div className="grid gap-4">
            {links.map(link => (
              <a
                key={link.id}
                href={link.href}
                className="block p-4 border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <h3 className="font-medium">{link.name}</h3>
                <p className="text-sm text-muted-foreground">{link.owner}</p>
              </a>
            ))}
          </div>
        </div>
      ) : (
        clients.length === 0 && (
          <p className="text-center text-muted-foreground">
            No public feedback links available
          </p>
        )
      )}
    </div>
  );
}
