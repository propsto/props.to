import { describe, expect, it } from "vitest";
import { type ExportableFeedback, toPropsExport } from "./feedback-export";

const user = {
  firstName: "Ada",
  lastName: "Lovelace",
  profileUrl: "https://app.props.to/ada",
};
const now = new Date("2026-12-07T12:00:00Z");

function prop(over: Partial<ExportableFeedback> = {}): ExportableFeedback {
  return {
    id: 9007199254740993n,
    createdAt: new Date("2026-11-01T09:30:00Z"),
    visibility: "PRIVATE",
    feedbackType: "RECOGNITION",
    fieldsData: { f1: "Shipped the migration", f2: 5 },
    submitterNameSnapshot: "Grace Hopper",
    submitterDomainSnapshot: "acme.com",
    submitterVerified: false,
    organizationNameSnapshot: "Acme",
    groupNameSnapshot: null,
    recipientLevelName: "Senior",
    organization: { name: "Acme Corp (renamed)" },
    group: { name: "Platform" },
    link: { name: "Q4 props" },
    template: {
      name: "Quick props",
      fields: [
        { id: "f1", label: "What did they do?", type: "TEXTAREA" },
        { id: "f2", label: "Impact", type: "RATING" },
      ],
    },
    values: [{ value: { name: "Ownership" } }],
    ...over,
  };
}

describe("toPropsExport", () => {
  it("maps a named prop to the export shape", () => {
    expect(toPropsExport(user, [prop()], now)).toEqual({
      format: "props.to/export/v1",
      exportedAt: "2026-12-07T12:00:00.000Z",
      subject: { name: "Ada Lovelace", profile: "https://app.props.to/ada" },
      props: [
        {
          id: "9007199254740993",
          issuedAt: "2026-11-01T09:30:00.000Z",
          issuer: {
            anonymous: false,
            name: "Grace Hopper",
            accountDomain: "acme.com",
            emailVerified: false,
          },
          claim: [
            { question: "What did they do?", answer: "Shipped the migration" },
            { question: "Impact", answer: 5 },
          ],
          context: {
            organization: "Acme",
            group: "Platform",
            link: "Q4 props",
            template: "Quick props",
            type: "RECOGNITION",
            values: ["Ownership"],
            recipientLevel: "Senior",
          },
          status: "active",
        },
      ],
    });
  });

  it("marks a verified giver", () => {
    const [p] = toPropsExport(
      user,
      [prop({ submitterVerified: true }), prop()],
      now,
    ).props;
    expect(p.issuer).toEqual({
      anonymous: false,
      name: "Grace Hopper",
      accountDomain: "acme.com",
      emailVerified: true,
    });
  });

  it("gives an anonymous prop no giver fields", () => {
    const [p] = toPropsExport(
      user,
      [prop({ visibility: "ANONYMOUS" })],
      now,
    ).props;
    expect(p.issuer).toEqual({ anonymous: true });
    expect(JSON.stringify(p)).not.toContain("Grace");
    expect(JSON.stringify(p)).not.toContain("acme.com");
  });

  it("never carries an email address", () => {
    const out = JSON.stringify(
      toPropsExport(
        user,
        [{ ...prop(), submitterEmail: "grace@acme.com" } as ExportableFeedback],
        now,
      ),
    );
    expect(out).not.toContain("@");
  });
});
