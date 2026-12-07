"use client";

import * as React from "react";
import { Info } from "lucide-react";
import { Button } from "@propsto/ui/atoms/button";
import { CONVERSATION_STAGES } from "@propsto/data/utils/conversation-stages";

const STORAGE_KEY = "propsto:conversations-notice-dismissed";

// Read from the stage definitions, so the notice follows the code that mails
const ADMIN_NOTICE_FROM = CONVERSATION_STAGES.find(s => s.notifiesAdmins);

// Shown on first use of conversations, until dismissed on this browser
export function ConversationsNotice(): React.ReactNode {
  // Hidden until we know it was never dismissed, so returning users see no flash
  const [show, setShow] = React.useState(false);
  React.useEffect(() => {
    try {
      setShow(localStorage.getItem(STORAGE_KEY) !== "1");
    } catch {
      setShow(true);
    }
  }, []);

  if (!show) return null;

  const dismiss = (): void => {
    setShow(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Storage blocked: the notice comes back next visit, which is fine
    }
  };

  return (
    <aside
      data-testid="conversations-notice"
      aria-label="How conversations work"
      className="flex gap-3 rounded-lg border bg-muted/50 p-4 text-sm"
    >
      <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="space-y-2">
        <p className="font-medium">How conversations work</p>
        <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
          <li>
            Conversations are separate from props and feedback. Only a lead or
            an org admin opens one.
          </li>
          <li>
            The stages are the usual order, not a fixed ladder: a conversation
            can start at any stage and a stage can be repeated.
          </li>
          <li>The member is emailed at every step, from the first one.</li>
          {ADMIN_NOTICE_FROM ? (
            <li>
              Org owners and admins are also emailed from the step &ldquo;
              {ADMIN_NOTICE_FROM.label}&rdquo; on.
            </li>
          ) : null}
          <li>
            Leads of the member&apos;s groups and org owners and admins read
            every step, internal notes included. The member reads the shared
            parts of each step only, never the internal notes.
          </li>
        </ul>
        <Button size="sm" variant="outline" onClick={dismiss}>
          Got it
        </Button>
      </div>
    </aside>
  );
}
