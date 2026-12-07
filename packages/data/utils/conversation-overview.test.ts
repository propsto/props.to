import { describe, expect, it } from "vitest";
import {
  NO_GROUP_NAME,
  summarizeConversations,
  type ConversationOverviewRow,
} from "./conversation-overview";

const lead = { id: "lead-1", name: "Lea Lead" };
const design = { id: "g-design", name: "Design" };
const platform = { id: "g-platform", name: "Platform" };

function row(
  overrides: Partial<ConversationOverviewRow> = {},
): ConversationOverviewRow {
  return {
    status: "OPEN",
    openedBy: lead,
    groups: [design],
    stages: ["DIRECT"],
    ...overrides,
  };
}

describe("summarizeConversations", () => {
  it("counts each conversation at its highest stage reached", () => {
    const { totals } = summarizeConversations([
      row({ stages: ["DIRECT"] }),
      row({ stages: ["DIRECT", "REPEATED"] }),
      row({ stages: ["FINAL", "DIRECT", "REPEATED"] }),
      row({ stages: ["REPEATED", "DIRECT"] }),
    ]);
    expect(totals.opened).toBe(4);
    expect(totals.reached).toEqual({ DIRECT: 1, REPEATED: 2, FINAL: 1 });
  });

  it("counts open and resolved conversations, leaving closed ones in neither", () => {
    const { totals } = summarizeConversations([
      row({ status: "OPEN" }),
      row({ status: "RESOLVED" }),
      row({ status: "CLOSED" }),
    ]);
    expect(totals).toMatchObject({ opened: 3, open: 1, resolved: 1 });
  });

  it("counts a subject in two groups once under each group and once in totals", () => {
    const overview = summarizeConversations([
      row({ groups: [design, platform], stages: ["DIRECT", "REPEATED"] }),
    ]);
    expect(overview.totals.opened).toBe(1);
    expect(overview.byGroup.map(g => [g.name, g.opened])).toEqual([
      ["Design", 1],
      ["Platform", 1],
    ]);
    expect(overview.byGroup.every(g => g.reached.REPEATED === 1)).toBe(true);
  });

  it("puts a subject in no group under No group", () => {
    const { byGroup } = summarizeConversations([
      row({ groups: [] }),
      row({ groups: [design] }),
    ]);
    expect(byGroup.map(g => [g.name, g.opened])).toEqual([
      ["Design", 1],
      [NO_GROUP_NAME, 1],
    ]);
  });

  it("counts conversations resolved without going past the first stage", () => {
    const { totals } = summarizeConversations([
      row({ status: "RESOLVED", stages: ["DIRECT"] }),
      row({ status: "RESOLVED", stages: ["DIRECT", "DIRECT"] }),
      row({ status: "RESOLVED", stages: ["DIRECT", "REPEATED"] }),
      row({ status: "OPEN", stages: ["DIRECT"] }),
      row({ status: "CLOSED", stages: ["DIRECT"] }),
    ]);
    expect(totals.resolved).toBe(3);
    expect(totals.resolvedAtFirstStage).toBe(2);
  });

  it("groups conversations by the lead who opened them", () => {
    const other = { id: "lead-2", name: "Ola Other" };
    const { byLead } = summarizeConversations([
      row(),
      row({ status: "RESOLVED" }),
      row({ openedBy: other }),
      row({ openedBy: null }),
    ]);
    expect(byLead.map(l => [l.name, l.opened, l.resolved])).toEqual([
      ["Lea Lead", 2, 1],
      ["No lead recorded", 1, 0],
      ["Ola Other", 1, 0],
    ]);
  });
});
