import Link from "next/link";
import { createAuditLog, getOrgReadableFeedback } from "@propsto/data/repos";
import { Badge } from "@propsto/ui/atoms/badge";
import { Button } from "@propsto/ui/atoms/button";
import { Card, CardContent } from "@propsto/ui/atoms/card";
import { cn } from "@propsto/ui/lib/utils";
import { Pager, parsePage } from "@/app/_components/pager";
import { giverRelationshipLabel } from "@/lib/giver-relationship";
import { answersOf, giverLabel, recipientLabel } from "@/lib/org-feedback";

const PAGE_SIZE = 25;

// The list of feedback given through an org's links, for the two readers it
// has: owners and admins (every client and project) and, when the org allows
// it, a lead (only the clients and projects they lead). The caller has already
// checked who is reading. Anonymous props are a separate list with no giver,
// no id and no date finer than the month.
export async function OrgFeedbackView({
  org,
  userId,
  basePath,
  query,
  title,
  intro,
  projects,
  lead,
}: {
  org: { id: string; name: string };
  userId: string;
  basePath: string;
  query: { view?: string; page?: string; project?: string };
  title: string;
  intro: React.ReactNode;
  // The filter's choices, by name
  projects: string[];
  // A lead's limit: the ids of the clients and projects they lead
  lead?: string[];
}): Promise<React.ReactNode> {
  const anonymous = query.view === "anonymous";
  const page = parsePage(query.page);
  // Only a name on the list: anything else in the URL is no filter
  const project = projects.find(name => name === query.project);
  // The view and the filter travel together in every link on the page
  const href = (view: "named" | "anonymous"): string => {
    const search = new URLSearchParams({
      ...(view === "anonymous" && { view }),
      ...(project && { project }),
    }).toString();
    return search ? `${basePath}?${search}` : basePath;
  };

  // Reading other people's feedback is recorded, like reading conversations
  const [result, audited] = await Promise.all([
    getOrgReadableFeedback(org.id, {
      anonymous,
      project,
      lead,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    createAuditLog({
      organizationId: org.id,
      actorId: userId,
      action: "FEEDBACK_READ",
      resourceType: "feedback",
      details: {
        view: anonymous ? "anonymous" : "named",
        page,
        ...(project && { project }),
        ...(lead && { lead: true }),
      },
    }),
  ]);
  const rows = result.success ? result.data.feedbacks : [];
  const total = result.success ? result.data.total : 0;

  // No record, no read
  if (!audited.success) {
    throw new Error("Could not record this read in the audit log");
  }

  const tabs = [
    { label: "Named", href: href("named"), current: !anonymous },
    { label: "Anonymous", href: href("anonymous"), current: anonymous },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{intro}</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <a
            href={`${basePath}/export${project ? `?project=${encodeURIComponent(project)}` : ""}`}
            download
          >
            Download CSV
          </a>
        </Button>
      </div>

      <div className="flex gap-2 text-sm">
        {tabs.map(tab => (
          <Link
            key={tab.label}
            href={tab.href}
            aria-current={tab.current ? "page" : undefined}
            className={cn(
              "rounded-md border px-3 py-1 hover:border-primary/50",
              tab.current && "border-primary font-medium text-primary",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {/* A lead of one client or project has nothing to choose between */}
      {projects.length > (lead ? 1 : 0) && (
        <form
          action={basePath}
          className="flex items-center gap-2 text-sm"
          data-testid="org-feedback-project-filter"
        >
          {anonymous && <input type="hidden" name="view" value="anonymous" />}
          <label htmlFor="project">Client or project</label>
          <select
            id="project"
            name="project"
            defaultValue={project ?? ""}
            className="h-8 rounded-md border border-input bg-transparent py-0 pr-8 pl-2"
          >
            <option value="">All</option>
            {projects.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <Button type="submit" variant="outline" size="sm">
            Filter
          </Button>
          <span className="text-xs text-muted-foreground">
            Where the recipient worked when the feedback was written.
          </span>
        </form>
      )}

      {anonymous && (
        <p className="text-xs text-muted-foreground">
          Anonymous feedback stores no giver. It is listed apart from named
          feedback, by month and otherwise in no order, so its place in the list
          says nothing about who wrote it.
        </p>
      )}

      {rows.length === 0 ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="org-feedback-empty"
        >
          Nothing to show yet.
        </p>
      ) : (
        <div className="grid gap-4" data-testid="org-feedback-list">
          {/* Index keys on purpose: a feedback id is sequential and would date the row */}
          {rows.map((row, index) => (
            <Card key={index}>
              <CardContent className="space-y-3 pt-6 text-sm">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium">{giverLabel(row.giver)}</span>
                  <span className="text-muted-foreground">to</span>
                  <span className="font-medium">
                    {recipientLabel(row.recipient)}
                  </span>
                  <span className="text-muted-foreground">· {row.period}</span>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span>{row.linkName ?? row.templateName}</span>
                  {row.giver?.relationship && (
                    <span>
                      · {giverRelationshipLabel[row.giver.relationship]}
                    </span>
                  )}
                  {row.projects.length > 0 && (
                    <span>· {row.projects.join(" · ")}</span>
                  )}
                  {row.values.map(value => (
                    <Badge key={value} variant="secondary">
                      {value}
                    </Badge>
                  ))}
                </div>
                {answersOf(row).map(answer => (
                  <div key={answer.label}>
                    <p className="font-medium">{answer.label}</p>
                    <p className="whitespace-pre-wrap text-muted-foreground">
                      {answer.value}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Pager
        basePath={href(anonymous ? "anonymous" : "named")}
        currentPage={page}
        totalPages={Math.ceil(total / PAGE_SIZE)}
      />
    </div>
  );
}
