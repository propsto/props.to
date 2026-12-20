import type { LinkAudience } from "@propsto/data/shared";

// The audience rings an entity link can be for, in the order the dialog lists
// them. NULL on a link reads as PUBLIC.
export const LINK_AUDIENCES = [
  "TEAM",
  "COMPANY",
  "INVITED",
  "PUBLIC",
] satisfies LinkAudience[];

export const LINK_AUDIENCE_LABELS: Record<LinkAudience, string> = {
  TEAM: "Team",
  COMPANY: "Company",
  INVITED: "Invited outsiders",
  PUBLIC: "Public",
};

export function isLinkAudience(value: unknown): value is LinkAudience {
  return (LINK_AUDIENCES as unknown[]).includes(value);
}

export function linkAudienceLabel(
  audience: LinkAudience | null | undefined,
): string {
  return LINK_AUDIENCE_LABELS[audience ?? "PUBLIC"];
}
