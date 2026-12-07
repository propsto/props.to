"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ConversationKind, ConversationStage } from "@prisma/client";
import { Button } from "@propsto/ui/atoms/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@propsto/ui/atoms/dialog";
import { Input } from "@propsto/ui/atoms/input";
import { Label } from "@propsto/ui/atoms/label";
import { Textarea } from "@propsto/ui/atoms/textarea";
import { toast } from "@propsto/ui/atoms/sonner";
import { KIND_LABELS, STAGE_LABELS } from "@/lib/conversation-labels";
import {
  addStepAction,
  attachEvidenceAction,
  openConversationAction,
  resolveConversationAction,
  type StepPayload,
} from "./actions";

type Ctx = { orgSlug: string; memberSlug: string };
type ActionResult = { success: boolean; error?: string };

const selectClass =
  "h-9 w-full rounded-md border bg-transparent py-0 pr-8 pl-2 text-sm";

// The triage question asked before anything is recorded. Only the two kinds
// a conversation can have lead to the form.
type Triage = "" | "MISTAKE" | ConversationKind | "REFER";

const TRIAGE_OPTIONS: { value: Exclude<Triage, "">; label: string }[] = [
  { value: "MISTAKE", label: "An honest mistake" },
  { value: "PERFORMANCE", label: KIND_LABELS.PERFORMANCE },
  { value: "CONDUCT", label: KIND_LABELS.CONDUCT },
  {
    value: "REFER",
    label: "Harassment, discrimination, safety or a suspected crime",
  },
];

const TRIAGE_STOPS: Partial<Record<Triage, string>> = {
  MISTAKE:
    "Honest mistakes need support, not a record. Talk it through and offer help. Nothing is recorded here.",
  REFER:
    "This is not something to handle in a conversation here. Take it to the person your organization names for these reports (HR, People or the owner) and follow that policy. Nothing is recorded here.",
};

function readStep(form: HTMLFormElement): StepPayload {
  const data = new FormData(form);
  const text = (key: string): string => String(data.get(key) ?? "");
  return {
    stage: text("stage"),
    sharedNote: text("sharedNote"),
    internalNote: text("internalNote"),
    reviewAt: text("reviewAt"),
    currentUntil: text("currentUntil"),
    consequence: text("consequence"),
    occurredOn: text("occurredOn"),
    expectedChange: text("expectedChange"),
    supportOffered: text("supportOffered"),
    discussedLive: data.get("discussedLive") === "on",
  };
}

// Runs an action, refreshes the page data on success, toasts either way
function useAction(onSuccess?: () => void) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult>, okMessage: string): void =>
    start(async () => {
      const result = await fn();
      if (result.success) {
        toast.success(okMessage);
        router.refresh();
        onSuccess?.();
      } else {
        toast.error(result.error ?? "Something went wrong");
      }
    });
  return { pending, run };
}

function StepFields({
  stages,
  idPrefix,
}: {
  stages: ConversationStage[];
  idPrefix: string;
}): React.ReactElement {
  return (
    <>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-stage`}>Stage</Label>
        <select
          id={`${idPrefix}-stage`}
          name="stage"
          className={selectClass}
          defaultValue={stages[0]}
        >
          {stages.map(stage => (
            <option key={stage} value={stage}>
              {STAGE_LABELS[stage]}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-shared`}>What the member hears</Label>
        <Textarea
          id={`${idPrefix}-shared`}
          name="sharedNote"
          required
          placeholder="What happened and its impact"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-occurred`}>When it happened</Label>
        <Input id={`${idPrefix}-occurred`} type="date" name="occurredOn" />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-change`}>Change expected</Label>
        <Textarea
          id={`${idPrefix}-change`}
          name="expectedChange"
          placeholder="What should be different, in words the member can act on"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-support`}>Support offered</Label>
        <Textarea
          id={`${idPrefix}-support`}
          name="supportOffered"
          placeholder="Training, time, pairing or anything else you will do to help"
        />
      </div>
      <div className="flex items-center gap-2">
        <input
          id={`${idPrefix}-live`}
          type="checkbox"
          name="discussedLive"
          className="size-4"
        />
        <Label htmlFor={`${idPrefix}-live`}>
          We talked about this in person or on a call before I wrote it down
        </Label>
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-internal`}>Internal note</Label>
        <Textarea
          id={`${idPrefix}-internal`}
          name="internalNote"
          placeholder="Only leads and admins see this"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-review`}>Review date</Label>
        <Input id={`${idPrefix}-review`} type="date" name="reviewAt" />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-until`}>Current until</Label>
        <Input
          id={`${idPrefix}-until`}
          type="date"
          name="currentUntil"
          aria-describedby={`${idPrefix}-until-hint`}
        />
        <p
          id={`${idPrefix}-until-hint`}
          className="text-sm text-muted-foreground"
        >
          After this date the step no longer counts toward a later step. Left
          empty: 3, 6 or 12 months from today, depending on the stage.
        </p>
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-consequence`}>If nothing changes</Label>
        <Textarea
          id={`${idPrefix}-consequence`}
          name="consequence"
          placeholder="What happens if there is no change"
        />
      </div>
    </>
  );
}

export function OpenConversationDialog({
  orgSlug,
  memberSlug,
  values,
  stages,
}: Ctx & {
  // Present only when the org uses the values layer
  values?: { id: string; name: string }[];
  stages: ConversationStage[];
}): React.ReactElement {
  const [open, setOpen] = useState(false);
  const [triage, setTriage] = useState<Triage>("");
  const close = (next: boolean): void => {
    setOpen(next);
    if (!next) setTriage("");
  };
  const { pending, run } = useAction(() => close(false));
  const kind = triage === "PERFORMANCE" || triage === "CONDUCT" ? triage : null;
  const stop = TRIAGE_STOPS[triage];

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogTrigger asChild>
        <Button>Open conversation</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Open a conversation</DialogTitle>
          <DialogDescription>
            Record the first step. The member reads everything except the
            internal note.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={e => {
            e.preventDefault();
            if (!kind) return;
            const form = e.currentTarget;
            const data = new FormData(form);
            const valueId = String(data.get("valueId") ?? "") || null;
            const standard = String(data.get("standard") ?? "");
            const step = readStep(form);
            run(
              () =>
                openConversationAction(orgSlug, memberSlug, {
                  kind,
                  valueId,
                  standard,
                  step,
                }),
              "Conversation opened",
            );
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="open-kind">What is this about?</Label>
            <select
              id="open-kind"
              className={selectClass}
              required
              value={triage}
              onChange={e => setTriage(e.target.value as Triage)}
            >
              <option value="" disabled>
                Pick one
              </option>
              {TRIAGE_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          {stop ? (
            <p role="status" className="text-sm text-muted-foreground">
              {stop}
            </p>
          ) : null}
          {kind && values ? (
            <div className="space-y-1">
              <Label htmlFor="open-value">Value</Label>
              <select
                id="open-value"
                name="valueId"
                className={selectClass}
                defaultValue=""
              >
                <option value="">No value</option>
                {values.map(value => (
                  <option key={value.id} value={value.id}>
                    {value.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {kind ? (
            <>
              <div className="space-y-1">
                <Label htmlFor="open-standard">
                  Policy or written standard
                </Label>
                <Input id="open-standard" name="standard" />
              </div>
              <StepFields stages={stages} idPrefix="open" />
              <DialogFooter>
                <Button type="submit" disabled={pending}>
                  Open
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddStepDialog({
  orgSlug,
  memberSlug,
  conversationId,
  stages,
}: Ctx & {
  conversationId: string;
  stages: ConversationStage[];
}): React.ReactElement {
  const [open, setOpen] = useState(false);
  const { pending, run } = useAction(() => setOpen(false));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Add step</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add a step</DialogTitle>
          <DialogDescription>
            Stages move forward while earlier steps are still current. From the
            second stage on, the organization&apos;s admins are notified.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={e => {
            e.preventDefault();
            const step = readStep(e.currentTarget);
            run(
              () => addStepAction(orgSlug, memberSlug, conversationId, step),
              "Step added",
            );
          }}
        >
          <StepFields stages={stages} idPrefix={`step-${conversationId}`} />
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              Add
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AttachEvidenceForm({
  orgSlug,
  memberSlug,
  conversationId,
  options,
}: Ctx & {
  conversationId: string;
  options: { id: string; label: string }[];
}): React.ReactElement {
  const { pending, run } = useAction();
  const selectId = `evidence-${conversationId}`;

  return (
    <form
      className="flex items-center gap-2"
      onSubmit={e => {
        e.preventDefault();
        const feedbackId = String(
          new FormData(e.currentTarget).get("feedbackId") ?? "",
        );
        if (!feedbackId) return;
        run(
          () =>
            attachEvidenceAction(
              orgSlug,
              memberSlug,
              conversationId,
              feedbackId,
            ),
          "Evidence attached",
        );
      }}
    >
      <Label htmlFor={selectId} className="sr-only">
        Evidence
      </Label>
      <select id={selectId} name="feedbackId" className={selectClass}>
        {options.map(option => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <Button type="submit" variant="outline" disabled={pending}>
        Attach
      </Button>
    </form>
  );
}

export function ResolveButton({
  orgSlug,
  memberSlug,
  conversationId,
}: Ctx & { conversationId: string }): React.ReactElement {
  const { pending, run } = useAction();
  return (
    <Button
      variant="secondary"
      disabled={pending}
      onClick={() =>
        run(
          () => resolveConversationAction(orgSlug, memberSlug, conversationId),
          "Conversation resolved",
        )
      }
    >
      Resolve: back in good standing
    </Button>
  );
}
