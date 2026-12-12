import type { OrgReadableFeedback } from "@propsto/data/repos";
import { giverRelationshipLabel } from "./giver-relationship";
import { labelAnswers } from "./template-fields";

// The org admin's read of feedback given through the org's links: labels for
// the page and the CSV download. Anonymous rows arrive with `giver: null`, so
// nothing here can name their giver.

export const ANONYMOUS_GIVER = "Anonymous";

const NOT_A_MEMBER = " (not a current member)";

export function giverLabel(giver: OrgReadableFeedback["giver"]): string {
  if (!giver) return ANONYMOUS_GIVER;
  const name = giver.name ?? "No name given";
  if (!giver.signedIn) return `${name} (not signed in)`;
  return giver.isMember ? name : `${name}${NOT_A_MEMBER}`;
}

export function recipientLabel(
  recipient: OrgReadableFeedback["recipient"],
): string {
  const name = recipient.name || "No name";
  return recipient.isMember ? name : `${name}${NOT_A_MEMBER}`;
}

export function answersOf(
  row: Pick<OrgReadableFeedback, "fields" | "fieldsData">,
): { label: string; value: string }[] {
  const data =
    row.fieldsData && typeof row.fieldsData === "object"
      ? (row.fieldsData as Record<string, unknown>)
      : {};
  return labelAnswers(
    row.fields as Parameters<typeof labelAnswers>[0],
    data,
  ).map(a => ({
    label: a.label,
    value: Array.isArray(a.value) ? a.value.join("; ") : String(a.value),
  }));
}

// Every cell quoted. A cell that a spreadsheet would run as a formula (it
// starts with = + - @, a tab or a return) gets a leading apostrophe: the
// answers are free text written by anyone with the link.
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

const FIXED_COLUMNS = [
  "Period",
  "From",
  "Relationship",
  "To",
  "Projects",
  "Link",
  "Form",
  "Values",
] as const;

/** One row per prop, one column per distinct question in order of first use. */
export function toOrgFeedbackCsv(rows: OrgReadableFeedback[]): string {
  const answers = rows.map(answersOf);
  const questions = [...new Set(answers.flatMap(a => a.map(x => x.label)))];
  const lines = [
    [...FIXED_COLUMNS, ...questions],
    ...rows.map((row, i) => [
      row.period,
      giverLabel(row.giver),
      row.giver?.relationship
        ? giverRelationshipLabel[row.giver.relationship]
        : "",
      recipientLabel(row.recipient),
      row.projects.join("; "),
      row.linkName ?? "",
      row.templateName,
      row.values.join("; "),
      // Two fields may share a label: their answers share the column
      ...questions.map(q =>
        (answers[i] ?? [])
          .filter(a => a.label === q)
          .map(a => a.value)
          .join("; "),
      ),
    ]),
  ];
  // The BOM makes Excel read accented text as UTF-8
  return `\uFEFF${lines.map(line => line.map(cell).join(",")).join("\r\n")}\r\n`;
}
