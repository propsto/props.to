import { notFound } from "next/navigation";
import { getConversationOverview, getOrgLayers } from "@propsto/data/repos";
import type { ConversationOverviewLine } from "@propsto/data/utils/conversation-overview";
import { STAGES, STAGE_LABELS } from "@propsto/data/utils/conversation-stages";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@propsto/ui/atoms/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@propsto/ui/atoms/table";
import { requireOrgAdmin } from "@/server/require-org-admin";

function CountsTable({
  title,
  nameHeading,
  lines,
}: {
  title: string;
  nameHeading: string;
  lines: ConversationOverviewLine[];
}): React.ReactNode {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          <h3>{title}</h3>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {lines.length === 0 ? (
          <p className="text-sm text-muted-foreground">No conversations yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{nameHeading}</TableHead>
                <TableHead>Opened</TableHead>
                <TableHead>Open</TableHead>
                <TableHead>Resolved</TableHead>
                {STAGES.map(stage => (
                  <TableHead key={stage}>{STAGE_LABELS[stage]}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map(line => (
                <TableRow key={line.key}>
                  <TableCell>{line.name}</TableCell>
                  <TableCell>{line.opened}</TableCell>
                  <TableCell>{line.open}</TableCell>
                  <TableCell>{line.resolved}</TableCell>
                  {STAGES.map(stage => (
                    <TableCell key={stage}>{line.reached[stage]}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export default async function OrgAdminConversations({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}): Promise<React.ReactNode> {
  const { orgSlug } = await params;
  // Page-level guard: the layout's notFound does not stop this page from rendering data.
  const { org } = await requireOrgAdmin(orgSlug);

  const layers = await getOrgLayers(org.id);
  if (!layers.success || !layers.data.conversations) {
    notFound();
  }

  const result = await getConversationOverview(org.id);
  if (!result.success) {
    throw new Error("Could not load the conversation overview");
  }
  const { totals, byLead, byGroup } = result.data;
  const firstStage = STAGES[0];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Conversations</h2>
        <p className="text-sm text-muted-foreground">
          Counts only. This page never lists members and is not a score.
        </p>
      </div>

      <p className="text-sm" data-testid="conversation-overview-summary">
        {totals.opened} opened · {totals.open} open · {totals.resolved} resolved
        · {totals.resolvedAtFirstStage} resolved at &quot;
        {STAGE_LABELS[firstStage]}&quot;
      </p>

      <CountsTable title="By lead" nameHeading="Lead" lines={byLead} />
      <CountsTable title="By group" nameHeading="Group" lines={byGroup} />
    </div>
  );
}
