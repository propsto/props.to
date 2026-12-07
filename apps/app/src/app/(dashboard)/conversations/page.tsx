import { redirect } from "next/navigation";
import { getConversationsForUser } from "@propsto/data/repos";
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
import {
  redactConversation,
  type ConversationAccess,
} from "@/server/conversation-access";
import {
  KIND_LABELS,
  STAGE_LABELS,
  STATUS_LABELS,
  currentUntilText,
  personName,
} from "@/lib/conversation-labels";
import { ConversationsNotice } from "@/app/_components/conversations-notice";
import { StepResponse } from "./step-response";

// What the subject may see: shared fields, never the internal notes
const SUBJECT_ACCESS: ConversationAccess = {
  isSubject: true,
  canRead: true,
  canReadInternal: false,
  canWrite: false,
  canCreateFinal: false,
};

// The conversations a member is the subject of, across their organizations
export default async function ConversationsPage(): Promise<React.ReactNode> {
  const session = await auth();
  if (!session?.user?.id) {
    redirect(constServer.AUTH_URL);
  }

  const result = await getConversationsForUser(session.user.id);
  const conversations = (result.data ?? []).flatMap(conversation => {
    const redacted = redactConversation(conversation, SUBJECT_ACCESS);
    return redacted ? [redacted] : [];
  });
  const now = new Date();

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Conversations</h1>
        <p className="text-sm text-muted-foreground">
          Conversations your leads opened about your work: what was observed,
          the change expected, and when it is reviewed.
        </p>
      </div>

      <ConversationsNotice />

      {conversations.length === 0 ? (
        <p className="text-sm text-muted-foreground">No conversations.</p>
      ) : null}

      {conversations.map(conversation => (
        <Card key={conversation.id} data-testid="conversation">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              <span>{conversation.organization.name}</span>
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
            </CardTitle>
            <CardDescription>
              Opened {conversation.createdAt.toLocaleDateString()}
              {conversation.openedBy
                ? ` by ${personName(conversation.openedBy)}`
                : ""}
            </CardDescription>
          </CardHeader>
          <CardContent>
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
                  <StepResponse
                    stepId={step.id}
                    readOn={step.memberReadAt?.toLocaleDateString() ?? null}
                    memberReply={step.memberReply}
                    repliedOn={
                      step.memberRepliedAt?.toLocaleDateString() ?? null
                    }
                  />
                </li>
              ))}
            </ol>
            {conversation.status === "RESOLVED" && conversation.resolvedAt ? (
              <p className="pt-4 text-sm font-medium">
                Resolved on {conversation.resolvedAt.toLocaleDateString()}: back
                in good standing
              </p>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
