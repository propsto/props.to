import type { ConversationStage, ConversationStatus } from "@prisma/client";
import { STAGES, stageOrder } from "./conversation-stages";

export type ConversationOverviewRow = {
  status: ConversationStatus;
  openedBy: { id: string; name: string } | null;
  groups: { id: string; name: string }[];
  stages: ConversationStage[];
};

export type ConversationCounts = {
  opened: number;
  open: number;
  resolved: number;
  // Conversations whose highest stage reached is each stage
  reached: Record<ConversationStage, number>;
};

export type ConversationOverviewLine = ConversationCounts & {
  key: string;
  name: string;
};

export type ConversationOverview = {
  totals: ConversationCounts & { resolvedAtFirstStage: number };
  byLead: ConversationOverviewLine[];
  byGroup: ConversationOverviewLine[];
};

export const NO_GROUP_NAME = "No group";
export const NO_LEAD_NAME = "No lead recorded";

function emptyCounts(): ConversationCounts {
  return {
    opened: 0,
    open: 0,
    resolved: 0,
    reached: Object.fromEntries(STAGES.map(stage => [stage, 0])) as Record<
      ConversationStage,
      number
    >,
  };
}

function highestStage(stages: ConversationStage[]): ConversationStage | null {
  let highest: ConversationStage | null = null;
  for (const stage of stages) {
    if (highest === null || stageOrder(stage) > stageOrder(highest)) {
      highest = stage;
    }
  }
  return highest;
}

function add(
  counts: ConversationCounts,
  row: ConversationOverviewRow,
  highest: ConversationStage | null,
): void {
  counts.opened += 1;
  if (row.status === "OPEN") counts.open += 1;
  if (row.status === "RESOLVED") counts.resolved += 1;
  if (highest) counts.reached[highest] += 1;
}

function line(
  lines: Map<string, ConversationOverviewLine>,
  key: string,
  name: string,
): ConversationOverviewLine {
  let existing = lines.get(key);
  if (!existing) {
    existing = { key, name, ...emptyCounts() };
    lines.set(key, existing);
  }
  return existing;
}

function sorted(
  lines: Map<string, ConversationOverviewLine>,
): ConversationOverviewLine[] {
  return [...lines.values()].sort(
    (a, b) => b.opened - a.opened || a.name.localeCompare(b.name),
  );
}

/**
 * Counts of an organization's conversations, by lead and by group. Counts
 * only: no row names the subject of a conversation, and nothing here is a
 * score. A conversation counts once under each of its subject's groups.
 */
export function summarizeConversations(
  rows: ConversationOverviewRow[],
): ConversationOverview {
  const totals = { ...emptyCounts(), resolvedAtFirstStage: 0 };
  const byLead = new Map<string, ConversationOverviewLine>();
  const byGroup = new Map<string, ConversationOverviewLine>();

  for (const row of rows) {
    const highest = highestStage(row.stages);
    add(totals, row, highest);
    if (
      row.status === "RESOLVED" &&
      (highest === null || stageOrder(highest) === 0)
    ) {
      totals.resolvedAtFirstStage += 1;
    }

    const lead = row.openedBy
      ? line(byLead, row.openedBy.id, row.openedBy.name)
      : line(byLead, "", NO_LEAD_NAME);
    add(lead, row, highest);

    if (row.groups.length === 0) {
      add(line(byGroup, "", NO_GROUP_NAME), row, highest);
    }
    const seen = new Set<string>();
    for (const group of row.groups) {
      if (seen.has(group.id)) continue;
      seen.add(group.id);
      add(line(byGroup, group.id, group.name), row, highest);
    }
  }

  return { totals, byLead: sorted(byLead), byGroup: sorted(byGroup) };
}
