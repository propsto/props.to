"use client";

import { useId, useState, useTransition } from "react";
import { Button } from "@propsto/ui/atoms/button";
import { Checkbox } from "@propsto/ui/atoms/checkbox";
import { Label } from "@propsto/ui/atoms/label";
import { Textarea } from "@propsto/ui/atoms/textarea";
import { toast } from "@propsto/ui/atoms/sonner";
import {
  MAX_REJECT_REASON,
  MODERATION_CHECKS,
  type ModerationCheckKey,
  type ModerationChecks,
} from "@/lib/admin-input";
import { moderateFeedbackAction } from "./actions";

// One sentence per unticked question, used to prefill the return reason
const missingReason: Record<ModerationCheckKey, string> = {
  specific: "It does not name a specific thing the person did.",
  aboutWork: "It is about the person's personality, not their work.",
  outcome: "It does not say what it changed or led to.",
};

export function ModerationButtons({
  orgSlug,
  feedbackId,
}: {
  orgSlug: string;
  feedbackId: string;
}): React.ReactNode {
  const id = useId();
  const [isPending, startTransition] = useTransition();
  const [checks, setChecks] = useState<ModerationChecks>({
    specific: false,
    aboutWork: false,
    outcome: false,
  });
  const [returning, setReturning] = useState(false);
  const [reason, setReason] = useState("");

  const decide = (decision: "approve" | "reject"): void => {
    startTransition(async () => {
      const result = await moderateFeedbackAction(
        orgSlug,
        feedbackId,
        decision,
        decision === "reject" ? { checks, reason } : { checks },
      );
      if (!result.success) toast.error(result.error);
      else
        toast.success(
          decision === "approve"
            ? "Feedback approved"
            : "Returned to the giver",
        );
    });
  };

  const startReturn = (): void => {
    setReason(
      MODERATION_CHECKS.filter(({ key }) => !checks[key])
        .map(({ key }) => missingReason[key])
        .join(" "),
    );
    setReturning(true);
  };

  return (
    <div className="flex max-w-sm shrink-0 flex-col gap-3">
      <div className="flex flex-col gap-2">
        {MODERATION_CHECKS.map(({ key, label }) => (
          <div key={key} className="flex items-center gap-2">
            <Checkbox
              id={`${id}-${key}`}
              checked={checks[key]}
              disabled={isPending}
              onCheckedChange={value =>
                setChecks(prev => ({ ...prev, [key]: value === true }))
              }
            />
            <Label htmlFor={`${id}-${key}`} className="text-sm font-normal">
              {label}
            </Label>
          </div>
        ))}
      </div>

      {returning ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-reason`}>Reason shown to the giver</Label>
          <Textarea
            id={`${id}-reason`}
            value={reason}
            required
            maxLength={MAX_REJECT_REASON}
            disabled={isPending}
            onChange={e => setReason(e.target.value)}
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={isPending || !reason.trim()}
              onClick={() => decide("reject")}
            >
              Send back
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={() => setReturning(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button
            size="sm"
            disabled={isPending}
            onClick={() => decide("approve")}
          >
            Approve
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={startReturn}
          >
            Return to giver
          </Button>
        </div>
      )}
    </div>
  );
}
