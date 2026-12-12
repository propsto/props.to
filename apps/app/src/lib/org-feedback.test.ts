import type { OrgReadableFeedback } from "@propsto/data/repos";
import { describe, expect, it } from "vitest";
import { giverLabel, recipientLabel, toOrgFeedbackCsv } from "./org-feedback";

const base: OrgReadableFeedback = {
  period: "2026-12-11",
  giver: {
    name: "Ana Pérez",
    relationship: "PEER",
    signedIn: true,
    isMember: true,
  },
  recipient: { name: "Bruno Díaz", isMember: true },
  projects: ["Acme", "Billing app"],
  linkName: "Team Feedback",
  templateName: "Team Feedback",
  fields: [
    { id: "f1", label: "Strengths", type: "TEXTAREA" },
    { id: "f2", label: "Rating", type: "SELECT" },
  ],
  fieldsData: { f2: "Good", f1: 'Says "no" clearly' },
  values: ["Candor"],
};

describe("org feedback labels", () => {
  it("marks givers and recipients who are not current members", () => {
    expect(giverLabel(base.giver)).toBe("Ana Pérez");
    expect(giverLabel({ ...base.giver!, isMember: false })).toBe(
      "Ana Pérez (not a current member)",
    );
    expect(
      giverLabel({ ...base.giver!, signedIn: false, isMember: false }),
    ).toBe("Ana Pérez (not signed in)");
    expect(giverLabel(null)).toBe("Anonymous");
    expect(recipientLabel({ name: "Bruno Díaz", isMember: false })).toBe(
      "Bruno Díaz (not a current member)",
    );
  });
});

describe("toOrgFeedbackCsv", () => {
  it("writes one column per question and escapes quotes", () => {
    const [header, row] = toOrgFeedbackCsv([base]).trimEnd().split("\r\n");
    expect(header).toBe(
      '\uFEFF"Period","From","Relationship","To","Projects","Link","Form","Values","Strengths","Rating"',
    );
    expect(row).toBe(
      '"2026-12-11","Ana Pérez","Peer on the same team","Bruno Díaz","Acme; Billing app","Team Feedback","Team Feedback","Candor","Says ""no"" clearly","Good"',
    );
  });

  it("names no giver on an anonymous row", () => {
    const csv = toOrgFeedbackCsv([{ ...base, period: "2026-12", giver: null }]);
    expect(csv).toContain('"2026-12","Anonymous","","Bruno Díaz"');
    expect(csv).not.toContain("Ana");
  });

  it("keeps every answer of fields that share a label", () => {
    const csv = toOrgFeedbackCsv([
      {
        ...base,
        fields: [
          { id: "f1", label: "Notes", type: "TEXTAREA" },
          { id: "f2", label: "Notes", type: "TEXTAREA" },
        ],
        fieldsData: { f1: "First", f2: "Second" },
      },
    ]);
    const [header, row] = csv.trimEnd().split("\r\n");
    expect(header?.endsWith('"Values","Notes"')).toBe(true);
    expect(row?.endsWith('"First; Second"')).toBe(true);
  });

  it("defuses cells a spreadsheet would run as a formula", () => {
    const csv = toOrgFeedbackCsv([
      { ...base, fieldsData: { f1: '=HYPERLINK("http://x")' } },
    ]);
    expect(csv).toContain('"\'=HYPERLINK(""http://x"")"');
  });
});
