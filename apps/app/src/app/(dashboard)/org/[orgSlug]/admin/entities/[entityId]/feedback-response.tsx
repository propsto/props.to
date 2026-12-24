"use client";

import { useState, useTransition } from "react";
import {
  Button,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from "@propsto/ui/atoms";
import type { EntityFeedbackState } from "@propsto/data/shared";
import { entityFeedbackStateLabel } from "@/app/_components/feedback-list";
import { respondToEntityFeedbackAction } from "../actions";

const STATES: EntityFeedbackState[] = [
  "RECEIVED",
  "CONSIDERING",
  "DONE",
  "WONT_DO",
];

// The org's state and reply on one entity feedback item, shown to the giver
export function FeedbackResponse({
  orgSlug,
  entityId,
  feedbackId,
  state: savedState,
  reply: savedReply,
}: {
  orgSlug: string;
  entityId: string;
  feedbackId: string;
  state: EntityFeedbackState | null;
  reply: string | null;
}): React.ReactNode {
  const [state, setState] = useState<EntityFeedbackState>(
    savedState ?? "RECEIVED",
  );
  const [reply, setReply] = useState(savedReply ?? "");
  const [isPending, startTransition] = useTransition();

  const handleSave = (): void => {
    startTransition(async () => {
      const result = await respondToEntityFeedbackAction(
        orgSlug,
        entityId,
        feedbackId,
        { state, reply },
      );
      if (result.success) toast.success("Reply saved");
      else toast.error(result.error);
    });
  };

  const stateId = `state-${feedbackId}`;
  const replyId = `reply-${feedbackId}`;
  return (
    <div className="space-y-2 border-t pt-3">
      <div className="space-y-1">
        <Label htmlFor={stateId}>State</Label>
        <Select
          value={state}
          onValueChange={v => setState(v as EntityFeedbackState)}
        >
          <SelectTrigger id={stateId} className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATES.map(s => (
              <SelectItem key={s} value={s}>
                {entityFeedbackStateLabel[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor={replyId}>Reply</Label>
        <Textarea
          id={replyId}
          value={reply}
          onChange={e => setReply(e.target.value)}
          maxLength={2000}
          placeholder="What you did or will do about this"
        />
      </div>
      <Button size="sm" onClick={handleSave} disabled={isPending}>
        {isPending ? "Saving..." : "Save"}
      </Button>
    </div>
  );
}
