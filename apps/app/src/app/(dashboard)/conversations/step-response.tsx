"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@propsto/ui/atoms/button";
import { Label } from "@propsto/ui/atoms/label";
import { Textarea } from "@propsto/ui/atoms/textarea";
import { toast } from "@propsto/ui/atoms/sonner";
import { acknowledgeStepAction, replyToStepAction } from "./actions";

type ActionResult = { success: boolean; error?: string };

// Runs an action, refreshes the page data on success, toasts either way
function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult>, okMessage: string): void =>
    start(async () => {
      const result = await fn();
      if (result.success) {
        toast.success(okMessage);
        router.refresh();
      } else {
        toast.error(result.error ?? "Something went wrong");
      }
    });
  return { pending, run };
}

function formatDate(date: Date): string {
  return date.toLocaleDateString();
}

// The member's answer to one step: "I have read this" and one reply, both
// kept with the step
export function StepResponse({
  stepId,
  memberReadAt,
  memberReply,
  memberRepliedAt,
}: {
  stepId: string;
  memberReadAt: Date | null;
  memberReply: string | null;
  memberRepliedAt: Date | null;
}): React.ReactElement {
  const { pending, run } = useAction();
  const replyId = `reply-${stepId}`;

  return (
    <div className="mt-2 space-y-3 border-l-2 pl-3">
      {memberReadAt ? (
        <p className="text-sm text-muted-foreground">
          You marked this as read on {formatDate(memberReadAt)}. That does not
          mean you agree.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() =>
              run(() => acknowledgeStepAction(stepId), "Marked as read")
            }
          >
            I have read this
          </Button>
          <span className="text-sm text-muted-foreground">
            Marking a step as read does not mean you agree with it.
          </span>
        </div>
      )}

      {memberReply ? (
        <div className="space-y-1">
          <p className="text-sm font-medium">
            Your reply
            {memberRepliedAt ? ` · ${formatDate(memberRepliedAt)}` : ""}
          </p>
          <p className="whitespace-pre-line text-sm">{memberReply}</p>
        </div>
      ) : (
        <form
          className="space-y-2"
          onSubmit={e => {
            e.preventDefault();
            const reply = String(
              new FormData(e.currentTarget).get("reply") ?? "",
            );
            if (!reply.trim()) return;
            run(() => replyToStepAction(stepId, reply), "Reply saved");
          }}
        >
          <Label htmlFor={replyId}>Your reply</Label>
          <Textarea
            id={replyId}
            name="reply"
            required
            maxLength={5000}
            placeholder="Your account of what happened, or anything you want kept with this step"
          />
          <p className="text-sm text-muted-foreground">
            Your reply is kept with this step and cannot be changed after you
            save it. Your leads and org admins can read it.
          </p>
          <Button type="submit" size="sm" disabled={pending}>
            Save reply
          </Button>
        </form>
      )}
    </div>
  );
}
