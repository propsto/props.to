import type {
  FeedbackType,
  FeedbackVisibility,
  TemplateField,
} from "@propsto/data/shared";
import { labelAnswers } from "./template-fields";

// The free export of the props a person received: plain JSON whose fields are
// shaped like a credential (issuer, subject, claim, issuance time, status) so a
// standards wrapper stays cheap later. Unsigned for now.

export const EXPORT_FORMAT = "props.to/export/v1";

// The columns the export reads. Giver identity comes only from the snapshot
// columns frozen at the moment of giving; the giver's email is never read.
export type ExportableFeedback = {
  id: bigint;
  createdAt: Date;
  visibility: FeedbackVisibility;
  feedbackType: FeedbackType;
  fieldsData: unknown;
  submitterNameSnapshot: string | null;
  submitterDomainSnapshot: string | null;
  submitterVerified: boolean;
  organizationNameSnapshot: string | null;
  groupNameSnapshot: string | null;
  recipientLevelName: string | null;
  organization: { name: string } | null;
  group: { name: string } | null;
  link: { name: string } | null;
  template: {
    name: string;
    fields: Pick<TemplateField, "id" | "label" | "type">[];
  };
  values: { value: { name: string } }[];
};

export type PropsExportIssuer =
  | { anonymous: true }
  | {
      anonymous: false;
      name: string | null;
      accountDomain: string | null;
      emailVerified: boolean;
    };

export type PropsExport = {
  format: typeof EXPORT_FORMAT;
  exportedAt: string;
  subject: { name: string; profile: string | null };
  props: {
    id: string;
    issuedAt: string;
    issuer: PropsExportIssuer;
    claim: { question: string; answer: unknown }[];
    context: {
      organization: string | null;
      group: string | null;
      link: string | null;
      template: string;
      type: FeedbackType;
      values: string[];
      recipientLevel: string | null;
    };
    status: "active";
  }[];
};

export function toPropsExport(
  user: {
    firstName: string | null;
    lastName: string | null;
    profileUrl: string | null;
  },
  feedbacks: ExportableFeedback[],
  now: Date,
): PropsExport {
  return {
    format: EXPORT_FORMAT,
    exportedAt: now.toISOString(),
    subject: {
      name: [user.firstName, user.lastName].filter(Boolean).join(" "),
      profile: user.profileUrl,
    },
    props: feedbacks.map(f => ({
      id: f.id.toString(),
      issuedAt: f.createdAt.toISOString(),
      issuer:
        f.visibility === "ANONYMOUS"
          ? { anonymous: true }
          : {
              anonymous: false,
              name: f.submitterNameSnapshot,
              accountDomain: f.submitterDomainSnapshot,
              emailVerified: f.submitterVerified,
            },
      claim: labelAnswers(
        f.template.fields,
        f.fieldsData && typeof f.fieldsData === "object"
          ? (f.fieldsData as Record<string, unknown>)
          : {},
      ).map(a => ({ question: a.label, answer: a.value })),
      context: {
        organization:
          f.organizationNameSnapshot ?? f.organization?.name ?? null,
        group: f.groupNameSnapshot ?? f.group?.name ?? null,
        link: f.link?.name ?? null,
        template: f.template.name,
        type: f.feedbackType,
        values: f.values.map(v => v.value.name),
        recipientLevel: f.recipientLevelName,
      },
      status: "active",
    })),
  };
}
