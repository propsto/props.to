import Link from "next/link";
import { Button } from "@propsto/ui/atoms/button";

// Shown for every reason a viewer cannot read conversations about a member
// (not in the org, no such member, not a lead or admin) so the screen never
// tells whether the member or their conversations exist.
export function NoConversationAccess(): React.ReactNode {
  return (
    <div
      className="flex flex-col items-start gap-3 p-6"
      data-testid="conversation-no-access"
    >
      <h1 className="text-2xl font-semibold">
        You don&apos;t have access to this conversation
      </h1>
      <p className="text-sm text-muted-foreground">
        Only the member&apos;s leads and organization admins can read it. If you
        think you should, ask an admin of the organization.
      </p>
      <Button asChild variant="outline">
        <Link href="/">Back to the dashboard</Link>
      </Button>
    </div>
  );
}
