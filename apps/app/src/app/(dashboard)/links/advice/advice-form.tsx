"use client";

import React, { useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { Button } from "@propsto/ui/atoms/button";
import { Input } from "@propsto/ui/atoms/input";
import { Card, CardContent } from "@propsto/ui/atoms/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@propsto/ui/atoms/form";
import { createAdviceLinkAction } from "./actions";

const formSchema = z.object({
  topic: z
    .string()
    .trim()
    .min(1, "Tell us what you want advice on")
    .max(80, "Keep it to 80 characters or fewer"),
});

type FormValues = z.infer<typeof formSchema>;

export function AdviceForm(): React.JSX.Element {
  const [isPending, startTransition] = useTransition();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { topic: "" },
  });

  function onSubmit(values: FormValues): void {
    startTransition(async () => {
      // Redirects to /links on success
      const result = await createAdviceLinkAction(values.topic);
      if (result?.error) {
        form.setError("root", { message: result.error });
      }
    });
  }

  return (
    <Card className="max-w-2xl">
      <CardContent className="pt-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="topic"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>What do you want advice on?</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. the launch"
                      maxLength={80}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {form.formState.errors.root ? (
              <p className="text-sm text-destructive">
                {form.formState.errors.root.message}
              </p>
            ) : null}

            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : null}
              Create advice link
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
