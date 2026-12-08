import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import {
  getEntity,
  getEntityFeedback,
  getEntityFeedbackCounts,
  getFeedbackTemplate,
} from "@propsto/data/repos";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@propsto/ui/atoms/card";
import { Badge } from "@propsto/ui/atoms/badge";
import { ArrowLeft } from "lucide-react";
import { requireOrgAdmin } from "@/server/require-org-admin";
import { labelAnswers } from "@/lib/template-fields";
import { entityFeedbackStateLabel } from "@/app/_components/feedback-list";
import { linkAudienceLabel } from "../link-audience";
import { FeedbackResponse } from "./feedback-response";

// An entity's approved feedback. Pending feedback is in the moderation queue.
export default async function OrgAdminEntityFeedback({
  params,
}: {
  params: Promise<{ orgSlug: string; entityId: string }>;
}): Promise<React.ReactNode> {
  const { orgSlug, entityId } = await params;
  // Page-level guard: the layout's notFound does not stop this page from rendering data.
  const { org } = await requireOrgAdmin(orgSlug);

  // All reads are scoped to the admin's org, so another org's id is a 404.
  // Each source is read on its own so members never crowd outsiders out.
  const [
    entityResult,
    externalResult,
    internalResult,
    unrecordedResult,
    countsResult,
  ] = await Promise.all([
    getEntity(entityId, org.id),
    getEntityFeedback(entityId, org.id, { source: "EXTERNAL" }),
    getEntityFeedback(entityId, org.id, { source: "INTERNAL" }),
    getEntityFeedback(entityId, org.id, { source: null }),
    getEntityFeedbackCounts(org.id),
  ]);
  if (!entityResult.data) notFound();
  const entity = entityResult.data;
  const external = externalResult.data ?? [];
  const internal = internalResult.data ?? [];
  const unrecorded = unrecordedResult.data ?? [];
  const feedbacks = [...external, ...internal, ...unrecorded];
  const counts = (countsResult.success && countsResult.data[entity.id]) || {
    external: external.length,
    internal: internal.length,
    unrecorded: unrecorded.length,
  };

  const templateIds = [...new Set(feedbacks.map(f => f.templateId))];
  const templates = await Promise.all(templateIds.map(getFeedbackTemplate));
  const fieldsByTemplate = new Map(
    templateIds.map((id, i) => [id, templates[i]?.data?.fields ?? []]),
  );

  // Outsiders and members apart, never one combined total: insiders' feedback
  // says nothing about first-time users
  const sections = [
    {
      title: "From outside the organization",
      testId: "entity-feedback-external",
      count: counts.external,
      required: true,
      items: external,
    },
    {
      title: "From members",
      testId: "entity-feedback-internal",
      count: counts.internal,
      required: true,
      items: internal,
    },
    {
      title: "Source not recorded",
      testId: "entity-feedback-unrecorded",
      count: counts.unrecorded,
      required: false,
      items: unrecorded,
    },
  ];

  const renderFeedback = (feedback: (typeof feedbacks)[number]) => {
    const from =
      feedback.visibility === "ANONYMOUS"
        ? "Anonymous"
        : [feedback.submitter?.firstName, feedback.submitter?.lastName]
            .filter(Boolean)
            .join(" ") ||
          feedback.submitterName ||
          "Anonymous";
    const answers = labelAnswers(
      fieldsByTemplate.get(feedback.templateId) ?? [],
      (feedback.fieldsData as Record<string, unknown> | null) ?? {},
    );
    return (
      <Card key={feedback.id.toString()} data-testid="entity-feedback">
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-base">From {from}</CardTitle>
            <div className="flex gap-1">
              {feedback.source && (
                <Badge variant="secondary" data-testid="entity-feedback-source">
                  {feedback.source === "INTERNAL" ? "Member" : "External"}
                </Badge>
              )}
              {feedback.link && (
                <Badge variant="outline" data-testid="entity-feedback-ring">
                  {linkAudienceLabel(feedback.link.audience)}
                </Badge>
              )}
              <Badge variant="outline" data-testid="entity-feedback-state">
                {entityFeedbackStateLabel[feedback.ownerState ?? "RECEIVED"]}
              </Badge>
            </div>
          </div>
          <CardDescription>
            {feedback.link ? `${feedback.link.name} · ` : ""}
            {formatDistanceToNow(feedback.createdAt, { addSuffix: true })}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {feedback.context && (
            <p className="text-sm">
              <span className="font-medium">On:</span> {feedback.context}
            </p>
          )}
          {answers.map(a => (
            <div key={a.key}>
              <p className="text-sm font-medium">{a.label}</p>
              <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                {String(a.value)}
              </p>
            </div>
          ))}
          {feedback.values.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {feedback.values.map(v => (
                <Badge key={v.value.name} variant="secondary">
                  {v.value.name}
                </Badge>
              ))}
            </div>
          )}
          {feedback.ownerReply && (
            <p className="text-sm">
              <span className="font-medium">Your reply:</span>{" "}
              {feedback.ownerReply}
            </p>
          )}
          <FeedbackResponse
            orgSlug={orgSlug}
            entityId={entity.id}
            feedbackId={feedback.id.toString()}
            state={feedback.ownerState}
            reply={feedback.ownerReply}
          />
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/org/${orgSlug}/admin/entities`}
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          Entities
        </Link>
        <h2 className="text-lg font-semibold mt-2">{entity.name}</h2>
        <p className="text-sm text-muted-foreground">
          Approved feedback. New feedback from non-members waits in moderation
          first.
        </p>
      </div>

      {feedbacks.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No feedback yet
          </CardContent>
        </Card>
      ) : (
        sections
          .filter(section => section.required || section.count > 0)
          .map(section => (
            <section
              key={section.title}
              className="space-y-3"
              data-testid={section.testId}
            >
              <h3 className="text-sm font-semibold">
                {section.title} ({section.count})
              </h3>
              {section.items.map(renderFeedback)}
            </section>
          ))
      )}
    </div>
  );
}
