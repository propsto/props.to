import { notFound, redirect } from "next/navigation";
import type { ConversationStage } from "@prisma/client";
import {
  getAttachableFeedback,
  getConversationsForSubject,
  getMembershipByOrgSlug,
  getOrgMemberBySlug,
  getOrgValues,
  logConversationView,
} from "@propsto/data/repos";
import { constServer } from "@propsto/constants/server";
import { Badge } from "@propsto/ui/atoms/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@propsto/ui/atoms/card";
import { auth } from "@/server/auth.server";
import { getOrgLayers } from "@/lib/org-layers";
import {
  isStepCurrent,
  nextStages,
} from "@propsto/data/utils/conversation-stages";
import {
  canAddStage,
  getConversationAccess,
} from "@/server/conversation-access";
import {
  KIND_LABELS,
  STAGES,
  STAGE_LABELS,
  STATUS_LABELS,
  currentUntilText,
  personName,
} from "@/lib/conversation-labels";
import {
  AddStepDialog,
  AttachEvidenceForm,
  OpenConversationDialog,
  ResolveButton,
} from "./conversation-controls";
import { NoConversationAccess } from "./no-access";
import { ConversationsNotice } from "@/app/_components/conversations-notice";

interface MemberConversationsPageProps {
  params: Promise<{ orgSlug: string; memberSlug: string }>;
}

// Lead and admin view of the conversations about one member. The subject
// reads their own under /conversations; everyone else gets the same
// no-access screen, whether or not the member exists.
export default async function MemberConversationsPage({
  params,
}: MemberConversationsPageProps): Promise<React.ReactNode> {
  const { orgSlug, memberSlug } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    redirect(constServer.AUTH_URL);
  }
  const viewerId = session.user.id;

  const membership = await getMembershipByOrgSlug(viewerId, orgSlug);
  if (!membership.success || !membership.data) {
    return <NoConversationAccess />;
  }
  const org = membership.data.organization;
  const layers = await getOrgLayers(org.id);
  if (!layers.conversations) {
    notFound();
  }
  const member = await getOrgMemberBySlug(org.id, memberSlug);
  if (!member.success || !member.data) {
    return <NoConversationAccess />;
  }
  const subject = member.data.user;
  const access = await getConversationAccess(viewerId, org.id, subject.id);
  if (!access.canWrite) {
    return <NoConversationAccess />;
  }

  const [conversationsResult, valuesResult, attachableResult] =
    await Promise.all([
      getConversationsForSubject(org.id, subject.id),
      getOrgValues(org.id),
      getAttachableFeedback(org.id, subject.id),
    ]);
  const conversations = conversationsResult.data ?? [];
  // Only leads and admins reach this point, never the subject, so every read
  // here is someone else's. Nothing to record when there is nothing to read.
  if (conversations.length > 0) {
    await logConversationView({
      organizationId: org.id,
      actorId: viewerId,
      subjectUserId: subject.id,
      details: {
        subjectName: personName(subject),
        conversations: conversations.length,
        internalNotes: access.canReadInternal,
      },
    });
  }
  const values = (valuesResult.data ?? []).map(v => ({
    id: v.id,
    name: v.name,
  }));
  const attachable = (attachableResult.data ?? []).map(f => ({
    id: f.id.toString(),
    label: `${f.template.name} · ${f.createdAt.toLocaleDateString()}`,
  }));
  // Stages that require an admin are offered to admins only
  const allowedStages = STAGES.filter(stage => canAddStage(access, stage));
  const stagesFrom = (reached: ConversationStage[]): ConversationStage[] =>
    nextStages(reached).filter(stage => allowedStages.includes(stage));
  const subjectName = personName(subject);
  const now = new Date();

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">
            Conversations about {subjectName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {org.name}. {subject.firstName ?? subjectName} reads every step
            except the internal notes.
          </p>
        </div>
        <OpenConversationDialog
          orgSlug={orgSlug}
          memberSlug={memberSlug}
          values={layers.values ? values : undefined}
          stages={allowedStages}
        />
      </div>

      <ConversationsNotice />

      {conversations.length === 0 ? (
        <p className="text-sm text-muted-foreground">No conversations yet.</p>
      ) : null}

      {conversations.map(conversation => {
        // Only steps that are still current hold the conversation at a stage
        const nextStages = stagesFrom(
          conversation.steps
            .filter(s => isStepCurrent(s, now))
            .map(s => s.stage),
        );
        return (
          <Card key={conversation.id} data-testid="conversation">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={
                    conversation.status === "OPEN" ? "default" : "secondary"
                  }
                >
                  {STATUS_LABELS[conversation.status]}
                </Badge>
                {conversation.kind ? (
                  <Badge variant="outline">
                    {KIND_LABELS[conversation.kind]}
                  </Badge>
                ) : null}
                {conversation.value ? (
                  <Badge variant="outline">{conversation.value.name}</Badge>
                ) : null}
                {conversation.standard ? (
                  <Badge variant="outline">
                    Standard: {conversation.standard}
                  </Badge>
                ) : null}
                {conversation.levelNameSnapshot ? (
                  <Badge variant="outline">
                    Level: {conversation.levelNameSnapshot}
                  </Badge>
                ) : null}
              </CardTitle>
              <CardDescription>
                Opened {conversation.createdAt.toLocaleDateString()}
                {conversation.openedBy
                  ? ` by ${personName(conversation.openedBy)}`
                  : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ol className="space-y-4">
                {conversation.steps.map(step => (
                  <li key={step.id} className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <Badge variant="secondary">
                        {STAGE_LABELS[step.stage]}
                      </Badge>
                      <span className="text-muted-foreground">
                        {step.createdAt.toLocaleDateString()}
                        {step.owner ? ` · ${personName(step.owner)}` : ""}
                      </span>
                    </div>
                    <p className="whitespace-pre-line">{step.sharedNote}</p>
                    {step.occurredOn ? (
                      <p className="text-sm text-muted-foreground">
                        Happened on:{" "}
                        {step.occurredOn.toLocaleDateString(undefined, {
                          timeZone: "UTC",
                        })}
                      </p>
                    ) : null}
                    {step.expectedChange ? (
                      <p className="whitespace-pre-line text-sm text-muted-foreground">
                        Change expected: {step.expectedChange}
                      </p>
                    ) : null}
                    {step.supportOffered ? (
                      <p className="whitespace-pre-line text-sm text-muted-foreground">
                        Support offered: {step.supportOffered}
                      </p>
                    ) : null}
                    {step.discussedLive !== null ? (
                      <p className="text-sm text-muted-foreground">
                        Talked in person first:{" "}
                        {step.discussedLive ? "Yes" : "No"}
                      </p>
                    ) : null}
                    {step.internalNote ? (
                      <p className="whitespace-pre-line rounded-md bg-muted p-2 text-sm">
                        <span className="font-medium">Internal note: </span>
                        {step.internalNote}
                      </p>
                    ) : null}
                    {step.reviewAt ? (
                      <p className="text-sm text-muted-foreground">
                        Review date:{" "}
                        {step.reviewAt.toLocaleDateString(undefined, {
                          timeZone: "UTC",
                        })}
                      </p>
                    ) : null}
                    {step.currentUntil ? (
                      <p className="text-sm text-muted-foreground">
                        {currentUntilText(step.currentUntil, now)}
                      </p>
                    ) : null}
                    {step.consequence ? (
                      <p className="text-sm text-muted-foreground">
                        If nothing changes: {step.consequence}
                      </p>
                    ) : null}
                    {step.memberReply ? (
                      <div className="space-y-1 border-l-2 pl-3">
                        <p className="text-sm font-medium">
                          Reply from {subjectName}
                          {step.memberRepliedAt
                            ? ` · ${step.memberRepliedAt.toLocaleDateString()}`
                            : ""}
                        </p>
                        <p className="whitespace-pre-line text-sm">
                          {step.memberReply}
                        </p>
                      </div>
                    ) : null}
                    <p className="text-sm text-muted-foreground">
                      {step.memberReadAt
                        ? `Marked as read by ${subjectName} on ${step.memberReadAt.toLocaleDateString()}`
                        : "Not marked as read yet"}
                    </p>
                  </li>
                ))}
              </ol>

              {conversation.status === "RESOLVED" && conversation.resolvedAt ? (
                <p className="text-sm font-medium">
                  Resolved on {conversation.resolvedAt.toLocaleDateString()}:
                  back in good standing
                </p>
              ) : null}

              {conversation.evidence.length > 0 ? (
                <div>
                  <h3 className="text-sm font-medium">Evidence</h3>
                  <ul className="text-sm text-muted-foreground">
                    {conversation.evidence.map(feedback => (
                      <li key={feedback.id.toString()}>
                        {feedback.template.name} ·{" "}
                        {feedback.createdAt.toLocaleDateString()}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {conversation.status === "OPEN" ? (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {nextStages.length > 0 ? (
                    <AddStepDialog
                      orgSlug={orgSlug}
                      memberSlug={memberSlug}
                      conversationId={conversation.id}
                      stages={nextStages}
                    />
                  ) : null}
                  {attachable.length > 0 ? (
                    <AttachEvidenceForm
                      orgSlug={orgSlug}
                      memberSlug={memberSlug}
                      conversationId={conversation.id}
                      options={attachable}
                    />
                  ) : null}
                  <ResolveButton
                    orgSlug={orgSlug}
                    memberSlug={memberSlug}
                    conversationId={conversation.id}
                  />
                </div>
              ) : null}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
