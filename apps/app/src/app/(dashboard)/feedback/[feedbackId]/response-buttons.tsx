"use client";

import { useState, useTransition } from "react";
import type { RecipientResponse } from "@prisma/client";
import { Button } from "@propsto/ui/atoms/button";
import { toast } from "@propsto/ui/atoms/sonner";
import { respondToFeedbackAction } from "./actions";

const responses: { value: RecipientResponse; label: string }[] = [
  { value: "THANKS", label: "Thank them" },
  { value: "TELL_ME_MORE", label: "Tell me more" },
  { value: "ACTING_ON_IT", label: "I'm acting on this" },
];

// The recipient's one-tap answer to the giver. Choosing another replaces it.
export function ResponseButtons({
  feedbackId,
  current,
}: {
  feedbackId: string;
  current: RecipientResponse | null;
}): React.ReactNode {
  const [selected, setSelected] = useState(current);
  const [isPending, startTransition] = useTransition();

  const respond = (response: RecipientResponse): void => {
    const previous = selected;
    setSelected(response);
    startTransition(async () => {
      const result = await respondToFeedbackAction(feedbackId, response);
      if (!result.success) {
        setSelected(previous);
        toast.error(result.error);
      }
    });
  };

  return (
    <div className="flex flex-wrap gap-2" data-testid="feedback-response">
      {responses.map(({ value, label }) => (
        <Button
          key={value}
          size="sm"
          variant={selected === value ? "default" : "outline"}
          aria-pressed={selected === value}
          disabled={isPending}
          onClick={() => respond(value)}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
