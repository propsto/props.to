"use client";

import React, { useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@propsto/ui/atoms/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from "@propsto/ui/atoms/form";
import { Switch } from "@propsto/ui/atoms/switch";
import { RadioGroup, RadioGroupItem } from "@propsto/ui/atoms/radio-group";
import { Label } from "@propsto/ui/atoms/label";
import { Button } from "@propsto/ui/atoms/button";
import { toast } from "@propsto/ui/atoms/sonner";
import { updateFeedbackSettingsAction } from "./actions";

const formSchema = z.object({
  allowAnonymousFeedback: z.boolean(),
  enableFeedbackModeration: z.boolean(),
  autoApproveInternalFeedback: z.boolean(),
  allowMemberFormCreation: z.boolean(),
  propsInformReviews: z.enum(["undeclared", "yes", "no"]),
  leadsReadProjectFeedback: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

const reviewDeclarationOptions = [
  { value: "undeclared", label: "Not declared" },
  { value: "yes", label: "Yes, props may inform reviews" },
  { value: "no", label: "No, props are not used in reviews" },
] as const;

interface FeedbackSettingsFormProps {
  orgSlug: string;
  defaultSettings: {
    allowAnonymousFeedback: boolean;
    enableFeedbackModeration: boolean;
    autoApproveInternalFeedback: boolean;
    allowMemberFormCreation: boolean;
    propsInformReviews: "undeclared" | "yes" | "no";
    leadsReadProjectFeedback: boolean;
  };
}

export function FeedbackSettingsForm({
  orgSlug,
  defaultSettings,
}: FeedbackSettingsFormProps): React.JSX.Element {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: defaultSettings,
  });

  function onSubmit(values: FormValues): void {
    startTransition(async () => {
      const result = await updateFeedbackSettingsAction(orgSlug, values);
      if (result.success) {
        toast.success("Feedback settings saved");
        router.refresh();
      } else {
        toast.error(result.error ?? "Failed to save settings");
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Feedback Settings</CardTitle>
        <CardDescription>
          Configure how feedback works in your organization
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="allowMemberFormCreation"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">
                      Allow Member Form Creation
                    </FormLabel>
                    <FormDescription>
                      When disabled, members can only use organization-provided
                      templates
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="allowAnonymousFeedback"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">
                      Anonymous Feedback
                    </FormLabel>
                    <FormDescription>
                      Allow members to submit feedback anonymously
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="enableFeedbackModeration"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">
                      Feedback Moderation
                    </FormLabel>
                    <FormDescription>
                      Review feedback before it becomes visible to recipients
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="autoApproveInternalFeedback"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">
                      Auto-Approve Internal Feedback
                    </FormLabel>
                    <FormDescription>
                      Automatically approve feedback from organization members
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="propsInformReviews"
              render={({ field }) => (
                <FormItem className="space-y-3 rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">
                      Do props inform performance reviews?
                    </FormLabel>
                    <FormDescription>
                      Shown to everyone writing props through your
                      organization&apos;s links, and kept on each prop. A change
                      only applies to props written from then on. With Yes,
                      owners and admins can read feedback written from then on
                      on the Feedback page, and givers are told so.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <RadioGroup
                      aria-label="Do props inform performance reviews?"
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      {reviewDeclarationOptions.map(option => (
                        <div
                          key={option.value}
                          className="flex items-center gap-2"
                        >
                          <RadioGroupItem
                            id={`propsInformReviews-${option.value}`}
                            value={option.value}
                          />
                          <Label htmlFor={`propsInformReviews-${option.value}`}>
                            {option.label}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="leadsReadProjectFeedback"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">
                      Leads read their clients&apos; and projects&apos; feedback
                    </FormLabel>
                    <FormDescription>
                      Only with Yes above. A lead of a client or project can
                      then read and download feedback to the people on it,
                      anonymous feedback included, written from then on. Givers
                      are told before they write, and each read is written to
                      the audit log. On a small team a lead may recognise who
                      wrote an anonymous prop.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      aria-label="Leads read their clients' and projects' feedback"
                      checked={
                        field.value &&
                        form.watch("propsInformReviews") === "yes"
                      }
                      disabled={form.watch("propsInformReviews") !== "yes"}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Save Changes"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
