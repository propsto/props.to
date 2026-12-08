"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@propsto/ui/atoms/button";
import { Input } from "@propsto/ui/atoms/input";
import { Textarea } from "@propsto/ui/atoms/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@propsto/ui/atoms/card";
import { Label } from "@propsto/ui/atoms/label";
import { Switch } from "@propsto/ui/atoms/switch";
import { Checkbox } from "@propsto/ui/atoms/checkbox";
import { RadioGroup, RadioGroupItem } from "@propsto/ui/atoms/radio-group";
import type { GiverRelationship } from "@prisma/client";
import type { FeedbackLinkWithRelations } from "@propsto/data/repos/feedback-link";
import { giverRelationshipLabel } from "@/lib/giver-relationship";
import {
  fieldOptions,
  SCALE_MAX,
  validateFieldAnswers,
  type FieldAnswer,
  type FieldAnswers,
  type FieldSpec,
} from "@/lib/template-fields";
import { submitFeedbackAction } from "../actions";

// Only what the form needs: the whole link (recipient id, org memberships, counts)
// would be serialized into the public page's client payload
export type PublicFeedbackLink = Pick<
  FeedbackLinkWithRelations,
  "id" | "visibility"
> & { template: Pick<FeedbackLinkWithRelations["template"], "fields"> };

export type PublicOrgValue = {
  id: string;
  name: string;
  description: string | null;
};

// The recipient's level as an org member sees it beside the form
export type RecipientLevel = {
  name: string;
  summary: string | null;
  // Expectation text by value id
  expectations: Record<string, string>;
};

interface FeedbackSubmissionFormProps {
  link: PublicFeedbackLink;
  basePath: string;
  allowAnonymous?: boolean;
  // Present only when the org uses the values layer
  values?: PublicOrgValue[];
  recipientLevel?: RecipientLevel;
  // Entity links: what the visitor is giving feedback on (?context=), read-only
  context?: string;
  // The org's declaration of whether props inform performance reviews
  reviewNotice?: string;
  // Entity links: the thing's name; the thing, not a person, is the recipient
  subject?: string;
}

const selectClass =
  "flex h-9 w-full rounded-md border border-input bg-transparent pr-8 pl-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

export function FeedbackSubmissionForm({
  link,
  basePath,
  allowAnonymous = true,
  values,
  recipientLevel,
  context,
  reviewNotice,
  subject,
}: FeedbackSubmissionFormProps): React.JSX.Element {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isAnonymous, setIsAnonymous] = useState(
    allowAnonymous && link.visibility === "ANONYMOUS",
  );
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [submitterName, setSubmitterName] = useState("");
  const [submitterEmail, setSubmitterEmail] = useState("");
  const [relationship, setRelationship] = useState<GiverRelationship | "">("");
  const [project, setProject] = useState("");
  const [answers, setAnswers] = useState<FieldAnswers>({});
  const [valueIds, setValueIds] = useState<string[]>([]);
  const fields = link.template.fields;
  const tickedExpectations =
    recipientLevel && values
      ? values.filter(
          v => valueIds.includes(v.id) && recipientLevel.expectations[v.id],
        )
      : [];

  const setAnswer = (id: string, value: FieldAnswer | undefined): void =>
    setAnswers(prev => {
      const next = { ...prev };
      if (value === undefined || value === "") delete next[id];
      else next[id] = value;
      return next;
    });

  function handleSubmit(e: React.FormEvent): void {
    e.preventDefault();
    setError(null);

    const checked = validateFieldAnswers(fields, answers);
    if (checked.error !== undefined) {
      setError(checked.error);
      return;
    }
    const fieldsData = checked.data;

    startTransition(async () => {
      const result = await submitFeedbackAction({
        linkId: link.id,
        submitterName: isAnonymous ? undefined : submitterName || undefined,
        submitterEmail: isAnonymous ? undefined : submitterEmail || undefined,
        isAnonymous,
        fieldsData,
        valueIds,
        // Entity links carry ?context=; person and team links the typed
        // project, never on anonymous props (it can identify the giver)
        context:
          context ?? (isAnonymous ? undefined : project.trim() || undefined),
        relationship: isAnonymous ? undefined : relationship || undefined,
      });
      if (result.success) {
        router.push(`${basePath}/thanks`);
      } else {
        setError(result.error ?? "Failed to submit feedback");
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Share Your Feedback</CardTitle>
        <CardDescription>
          {subject
            ? `Your feedback helps improve ${subject}`
            : "Your feedback helps people grow and improve"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {context && (
            <p
              className="rounded-lg border bg-muted/50 p-4 text-sm"
              data-testid="feedback-context"
            >
              <span className="font-medium">
                You&apos;re giving feedback on:
              </span>{" "}
              {context}
            </p>
          )}
          {/* Anonymous toggle */}
          {allowAnonymous && link.visibility !== "ANONYMOUS" && (
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <Label>Submit anonymously</Label>
                <p className="text-sm text-muted-foreground">
                  {subject
                    ? "Your name is not stored with this feedback"
                    : "Your identity will be hidden from the recipient"}
                </p>
              </div>
              <Switch checked={isAnonymous} onCheckedChange={setIsAnonymous} />
            </div>
          )}

          {/* Submitter info (if not anonymous) */}
          {!isAnonymous && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="submitterName">Your Name (optional)</Label>
                <Input
                  id="submitterName"
                  placeholder="John Doe"
                  value={submitterName}
                  onChange={e => setSubmitterName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="submitterEmail">Your Email (optional)</Label>
                <Input
                  id="submitterEmail"
                  type="email"
                  placeholder="john@example.com"
                  value={submitterEmail}
                  onChange={e => setSubmitterEmail(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="relationship">
                  How do you know their work? (optional)
                </Label>
                <select
                  id="relationship"
                  className={selectClass}
                  value={relationship}
                  onChange={e =>
                    setRelationship(e.target.value as GiverRelationship | "")
                  }
                >
                  <option value="">Select...</option>
                  {Object.entries(giverRelationshipLabel).map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ),
                  )}
                </select>
              </div>
              {!context && (
                <div className="space-y-2">
                  <Label htmlFor="project">
                    Project or engagement (optional)
                  </Label>
                  <Input
                    id="project"
                    placeholder="e.g. Q3 billing migration"
                    maxLength={120}
                    value={project}
                    onChange={e => setProject(e.target.value)}
                  />
                </div>
              )}
            </div>
          )}

          {/* Template fields */}
          <div className="space-y-4">
            {fields.map(field => (
              <div key={field.id} className="space-y-2">
                <Label htmlFor={field.id}>
                  {field.label}
                  {field.required && (
                    <span className="text-destructive"> *</span>
                  )}
                </Label>
                <FieldInput
                  field={field}
                  value={answers[field.id]}
                  onChange={v => setAnswer(field.id, v)}
                />
                {field.helpText && (
                  <p className="text-sm text-muted-foreground">
                    {field.helpText}
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* Org values picker: only when the org uses the values layer */}
          {values && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium leading-none">
                {subject
                  ? "Which values did it show?"
                  : "Which values did they show?"}
              </legend>
              <div className="grid gap-2 pt-2 sm:grid-cols-2">
                {values.map(value => (
                  <div key={value.id} className="flex items-start gap-2">
                    <Checkbox
                      id={`value-${value.id}`}
                      checked={valueIds.includes(value.id)}
                      onCheckedChange={c =>
                        setValueIds(prev =>
                          c === true
                            ? [...prev, value.id]
                            : prev.filter(id => id !== value.id),
                        )
                      }
                    />
                    <div className="space-y-0.5">
                      <Label htmlFor={`value-${value.id}`}>{value.name}</Label>
                      {value.description && (
                        <p className="text-sm text-muted-foreground">
                          {value.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </fieldset>
          )}

          {/* Recipient's level expectations: org members only, see page.tsx */}
          {recipientLevel && (
            <details className="rounded-lg border p-4">
              <summary className="cursor-pointer text-sm font-medium">
                What we expect at this level
              </summary>
              <div className="space-y-3 pt-3 text-sm">
                <p>
                  <span className="font-medium">{recipientLevel.name}</span>
                  {recipientLevel.summary && (
                    <span className="text-muted-foreground">
                      {" "}
                      {recipientLevel.summary}
                    </span>
                  )}
                </p>
                {tickedExpectations.map(value => (
                  <div key={value.id}>
                    <p className="font-medium">{value.name}</p>
                    <p className="whitespace-pre-line text-muted-foreground">
                      {recipientLevel.expectations[value.id]}
                    </p>
                  </div>
                ))}
              </div>
            </details>
          )}

          {error && <div className="text-sm text-destructive">{error}</div>}

          {reviewNotice && (
            <p
              data-testid="review-notice"
              className="text-sm text-muted-foreground"
            >
              {reviewNotice}
            </p>
          )}

          {subject && (
            <p
              className="rounded-lg border bg-muted/50 p-4 text-sm"
              data-testid="thing-nudge"
            >
              This feedback is about {subject}, not about a person. To recognise
              someone or raise something with them, use their own props.to link.
            </p>
          )}

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Submitting..." : "Submit Feedback"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldSpec & { placeholder: string | null };
  value: FieldAnswer | undefined;
  onChange: (value: FieldAnswer | undefined) => void;
}): React.JSX.Element {
  const inputClass =
    "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";
  switch (field.type) {
    case "TEXTAREA":
      return (
        <Textarea
          id={field.id}
          placeholder={field.placeholder ?? undefined}
          className="min-h-[120px]"
          value={typeof value === "string" ? value : ""}
          onChange={e => onChange(e.target.value)}
        />
      );
    case "TEXT":
      return (
        <Input
          id={field.id}
          placeholder={field.placeholder ?? undefined}
          value={typeof value === "string" ? value : ""}
          onChange={e => onChange(e.target.value)}
        />
      );
    case "NUMBER":
      return (
        <Input
          id={field.id}
          type="number"
          placeholder={field.placeholder ?? undefined}
          value={typeof value === "number" ? value : ""}
          onChange={e =>
            onChange(e.target.value === "" ? undefined : Number(e.target.value))
          }
        />
      );
    case "DATE":
      return (
        <Input
          id={field.id}
          type="date"
          value={typeof value === "string" ? value : ""}
          onChange={e => onChange(e.target.value)}
        />
      );
    case "RATING":
    case "SCALE": {
      const max = SCALE_MAX[field.type]!;
      return (
        <div
          id={field.id}
          role="radiogroup"
          aria-label={field.label}
          className="flex flex-wrap gap-2"
        >
          {Array.from({ length: max }, (_, i) => i + 1).map(n => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={value === n}
              onClick={() => onChange(n)}
              className={`flex size-10 items-center justify-center rounded-full border-2 transition-colors ${
                value === n
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-muted hover:border-primary/50"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      );
    }
    case "SELECT":
      return (
        <select
          id={field.id}
          className={inputClass.replace("px-3", "pr-8 pl-3")}
          value={typeof value === "string" ? value : ""}
          onChange={e => onChange(e.target.value)}
        >
          <option value="">{field.placeholder ?? "Select..."}</option>
          {fieldOptions(field).map(o => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
    case "RADIO":
      return (
        <RadioGroup
          id={field.id}
          value={typeof value === "string" ? value : ""}
          onValueChange={onChange}
        >
          {fieldOptions(field).map(o => (
            <div key={o} className="flex items-center gap-2">
              <RadioGroupItem id={`${field.id}-${o}`} value={o} />
              <Label htmlFor={`${field.id}-${o}`}>{o}</Label>
            </div>
          ))}
        </RadioGroup>
      );
    case "CHECKBOX":
      return (
        <div className="flex items-center gap-2">
          <Checkbox
            id={field.id}
            checked={value === true}
            onCheckedChange={c => onChange(c === true ? true : undefined)}
          />
          <Label htmlFor={field.id}>{field.placeholder ?? "Yes"}</Label>
        </div>
      );
  }
}
