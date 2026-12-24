import type { GiverRelationship } from "@propsto/data/shared";

// How the giver knows the recipient's work: the feedback form's options and
// the feedback detail page's label
export const giverRelationshipLabel: Record<GiverRelationship, string> = {
  CLIENT: "Client or customer",
  PEER: "Peer on the same team",
  MANAGER: "Their manager",
  REPORT: "Reports to them",
  CROSS_TEAM: "Works with them across teams",
  OTHER: "Other",
};
