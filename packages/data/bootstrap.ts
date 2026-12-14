import type { PrismaClient } from "@prisma/client";

/**
 * Idempotent bootstrap of the global template categories and default
 * templates. Safe to run on production after every migration: existing rows
 * are updated in place by their fixed id, and a template's seed fields are
 * reconciled by order: an existing field is updated in place (its id never
 * changes, so answers already stored against it keep their references) and a
 * missing one is created. Fields are never deleted.
 *
 * The seed calls this too, so previews and prod share one definition.
 *
 * Quick Props has no values question: org values are picked on the form when
 * the org defines them (feedback layers plan, V2).
 */

export const BOOTSTRAP_IDS = {
  recognitionCategory: "00000000-0000-0000-0000-000000000030",
  reviewCategory: "00000000-0000-0000-0000-000000000031",
  thingCategory: "00000000-0000-0000-0000-000000000032",
  propsTemplate: "00000000-0000-0000-0000-000000000040",
  threeSixtyTemplate: "00000000-0000-0000-0000-000000000041",
  anonymousTemplate: "00000000-0000-0000-0000-000000000042",
  leadershipTemplate: "00000000-0000-0000-0000-000000000043",
  peerReviewTemplate: "00000000-0000-0000-0000-000000000044",
  directFeedbackTemplate: "00000000-0000-0000-0000-000000000045",
  adviceTemplate: "00000000-0000-0000-0000-000000000046",
  clientTemplate: "00000000-0000-0000-0000-000000000047",
  thingTemplate: "00000000-0000-0000-0000-000000000048",
  missItTemplate: "00000000-0000-0000-0000-000000000049",
  debriefTemplate: "00000000-0000-0000-0000-000000000050",
} as const;

const categories = [
  {
    id: BOOTSTRAP_IDS.recognitionCategory,
    name: "Recognition",
    description: "Templates for giving recognition and props",
    icon: "trophy",
  },
  {
    id: BOOTSTRAP_IDS.reviewCategory,
    name: "Performance Reviews",
    description: "Templates for structured feedback and reviews",
    icon: "clipboard",
  },
  {
    id: BOOTSTRAP_IDS.thingCategory,
    name: "Things",
    description:
      "Templates for feedback about a product, project, event or service",
    icon: "box",
  },
];

type FieldSeed = {
  label: string;
  type: "TEXT" | "TEXTAREA" | "SELECT" | "RATING" | "SCALE" | "RADIO" | "DATE";
  required: boolean;
  options?: string[];
  placeholder?: string;
  helpText?: string;
  order: number;
};

const templates: {
  id: string;
  name: string;
  description: string;
  feedbackType:
    | "RECOGNITION"
    | "THREE_SIXTY"
    | "ANONYMOUS"
    | "MANAGER_FEEDBACK"
    | "PEER_REVIEW"
    | "ADVICE";
  categoryId: string;
  // Only its own flow may use it: not a public default, so no template picker,
  // org assignment or fallback offers it
  flowOnly?: boolean;
  fields: FieldSeed[];
}[] = [
  {
    id: BOOTSTRAP_IDS.propsTemplate,
    name: "Quick Props",
    description: "A simple template for giving quick recognition and props.",
    feedbackType: "RECOGNITION",
    categoryId: BOOTSTRAP_IDS.recognitionCategory,
    fields: [
      {
        label: "What did they do?",
        type: "TEXTAREA",
        required: true,
        placeholder: "The specific thing they did",
        helpText:
          'Example: "You rewrote the onboarding checklist the week before launch."',
        order: 0,
      },
      {
        label: "What did it change for you?",
        type: "TEXTAREA",
        required: false,
        placeholder: "What it made possible, easier or better",
        order: 1,
      },
    ],
  },
  {
    id: BOOTSTRAP_IDS.threeSixtyTemplate,
    name: "360° Feedback",
    description:
      "Comprehensive feedback template for all-around performance insights.",
    feedbackType: "THREE_SIXTY",
    categoryId: BOOTSTRAP_IDS.reviewCategory,
    fields: [
      {
        label: "How would you rate their overall performance?",
        type: "RATING",
        required: true,
        helpText: "1 = Needs Improvement, 5 = Exceptional",
        order: 0,
      },
      {
        label: "What are their key strengths?",
        type: "TEXTAREA",
        required: true,
        placeholder: "Describe their strongest areas...",
        order: 1,
      },
      {
        label: "What areas could they improve?",
        type: "TEXTAREA",
        required: true,
        placeholder: "Provide constructive feedback...",
        order: 2,
      },
      {
        label: "How well do they communicate?",
        type: "SCALE",
        required: true,
        helpText: "1 = Poor, 10 = Excellent",
        order: 3,
      },
      {
        label: "How well do they collaborate with others?",
        type: "SCALE",
        required: true,
        helpText: "1 = Poor, 10 = Excellent",
        order: 4,
      },
      {
        label: "Any additional comments?",
        type: "TEXTAREA",
        required: false,
        placeholder: "Share any other thoughts...",
        order: 5,
      },
    ],
  },
  {
    id: BOOTSTRAP_IDS.anonymousTemplate,
    name: "Anonymous Feedback",
    description: "Share honest feedback anonymously.",
    feedbackType: "ANONYMOUS",
    categoryId: BOOTSTRAP_IDS.reviewCategory,
    fields: [
      {
        label: "What feedback would you like to share?",
        type: "TEXTAREA",
        required: true,
        placeholder: "Your identity will remain anonymous...",
        order: 0,
      },
      {
        label: "Category",
        type: "SELECT",
        required: true,
        options: [
          "Work Quality",
          "Communication",
          "Leadership",
          "Teamwork",
          "Other",
        ],
        order: 1,
      },
      {
        label: "How important is this feedback?",
        type: "RADIO",
        required: true,
        options: ["Critical", "High", "Medium", "Low"],
        order: 2,
      },
    ],
  },
  {
    id: BOOTSTRAP_IDS.leadershipTemplate,
    name: "Leadership Feedback",
    description: "Provide feedback on leadership effectiveness.",
    feedbackType: "MANAGER_FEEDBACK",
    categoryId: BOOTSTRAP_IDS.reviewCategory,
    fields: [
      {
        label: "How would you rate their leadership?",
        type: "RATING",
        required: true,
        helpText: "1 = Needs Improvement, 5 = Exceptional",
        order: 0,
      },
      {
        label: "Do they provide clear direction?",
        type: "SCALE",
        required: true,
        helpText: "1 = Never, 10 = Always",
        order: 1,
      },
      {
        label: "Do they support your professional growth?",
        type: "SCALE",
        required: true,
        helpText: "1 = Never, 10 = Always",
        order: 2,
      },
      {
        label: "What do they do well as a leader?",
        type: "TEXTAREA",
        required: true,
        placeholder: "Share specific examples...",
        order: 3,
      },
      {
        label: "How could they improve as a leader?",
        type: "TEXTAREA",
        required: true,
        placeholder: "Provide constructive suggestions...",
        order: 4,
      },
    ],
  },
  {
    id: BOOTSTRAP_IDS.peerReviewTemplate,
    name: "Peer Review",
    description: "Template for peer-to-peer feedback.",
    feedbackType: "PEER_REVIEW",
    categoryId: BOOTSTRAP_IDS.reviewCategory,
    fields: [
      {
        label: "How was it working with this person?",
        type: "TEXTAREA",
        required: true,
        placeholder: "Describe your collaboration experience...",
        order: 0,
      },
      {
        label: "Would you want to work with them again?",
        type: "RADIO",
        required: true,
        options: ["Definitely", "Probably", "Maybe", "Probably Not"],
        order: 1,
      },
      {
        label: "Overall rating of collaboration",
        type: "RATING",
        required: true,
        helpText: "1 = Difficult, 5 = Excellent",
        order: 2,
      },
      {
        label: "Any specific feedback?",
        type: "TEXTAREA",
        required: false,
        placeholder: "Additional thoughts...",
        order: 3,
      },
    ],
  },
  {
    // Step 1 of the escalation path: the fact, when, its impact, the change asked
    id: BOOTSTRAP_IDS.directFeedbackTemplate,
    name: "Direct feedback",
    description:
      "A lead's same-day feedback on a concrete problem: the fact, its impact, and the adjustment needed.",
    feedbackType: "MANAGER_FEEDBACK",
    categoryId: BOOTSTRAP_IDS.reviewCategory,
    fields: [
      {
        label: "Fact",
        type: "TEXTAREA",
        required: true,
        placeholder: "What happened, concretely",
        helpText: "A fact, not an impression",
        order: 0,
      },
      {
        label: "Date",
        type: "DATE",
        required: true,
        order: 1,
      },
      {
        label: "Impact",
        type: "TEXTAREA",
        required: true,
        placeholder: "Who or what it affected, and how",
        order: 2,
      },
      {
        label: "Adjustment needed",
        type: "TEXTAREA",
        required: true,
        placeholder: "The change expected from now on",
        order: 3,
      },
    ],
  },
  {
    // A recipient asks for one thing to do differently; answers stay private
    // to the person who asked. Used only by createAdviceLink
    id: BOOTSTRAP_IDS.adviceTemplate,
    name: "Ask for advice",
    description: "One question, answered privately to the person who asked.",
    feedbackType: "ADVICE",
    categoryId: BOOTSTRAP_IDS.reviewCategory,
    flowOnly: true,
    fields: [
      {
        label: "What is one thing I could do differently next time?",
        type: "TEXTAREA",
        required: true,
        placeholder: "One concrete thing",
        helpText: "Only the person who asked will see this.",
        order: 0,
      },
    ],
  },
  {
    // For givers outside the recipient's company; used by ensureClientLink.
    id: BOOTSTRAP_IDS.clientTemplate,
    name: "Client feedback",
    description:
      "For clients and other people outside your team. One question; they sign in to props.to to answer it.",
    feedbackType: "RECOGNITION",
    categoryId: BOOTSTRAP_IDS.recognitionCategory,
    fields: [
      {
        label: "What difference did their work make to you?",
        type: "TEXTAREA",
        required: true,
        placeholder: "What changed for you or your team",
        helpText:
          'Example: "The new booking flow cut our no-shows by a third."',
        order: 0,
      },
    ],
  },
  {
    // Two questions about a thing: open-ended praise first, then one change.
    // No rating or recommend score on purpose
    id: BOOTSTRAP_IDS.thingTemplate,
    name: "Thing feedback",
    description:
      "Two questions about a product, project, event or service: what worked, and the one thing to change.",
    feedbackType: "RECOGNITION",
    categoryId: BOOTSTRAP_IDS.thingCategory,
    fields: [
      {
        label: "What worked?",
        type: "TEXTAREA",
        required: true,
        placeholder: "What was useful, clear or enjoyable",
        helpText: "Be specific: which part, and what it let you do",
        order: 0,
      },
      {
        label: "What one thing would you change?",
        type: "TEXTAREA",
        required: false,
        placeholder: "The single change that would help you most",
        order: 1,
      },
      {
        label: "This is mostly",
        type: "RADIO",
        required: false,
        options: ["Praise", "Problem", "Idea", "Question"],
        order: 2,
      },
      {
        label: "How are you using it?",
        type: "TEXT",
        required: false,
        placeholder: "e.g. every day at work, tried it once, evaluating it",
        order: 3,
      },
    ],
  },
  {
    id: BOOTSTRAP_IDS.missItTemplate,
    name: "Would you miss it?",
    description:
      "Asks how people would feel if this no longer existed, and why.",
    feedbackType: "RECOGNITION",
    categoryId: BOOTSTRAP_IDS.thingCategory,
    fields: [
      {
        label: "How would you feel if this no longer existed?",
        type: "RADIO",
        required: true,
        options: [
          "Very disappointed",
          "Somewhat disappointed",
          "Not disappointed",
        ],
        order: 0,
      },
      {
        label: "Why?",
        type: "TEXTAREA",
        required: false,
        order: 1,
      },
    ],
  },
  {
    // A blameless debrief: facts and causes in the process, not people
    id: BOOTSTRAP_IDS.debriefTemplate,
    name: "Debrief",
    description:
      "After a project, release, event or incident: what was intended, what happened, why, and what next.",
    feedbackType: "RECOGNITION",
    categoryId: BOOTSTRAP_IDS.thingCategory,
    fields: [
      {
        label: "What was intended?",
        type: "TEXTAREA",
        required: true,
        placeholder: "The goal or plan, in a sentence or two",
        order: 0,
      },
      {
        label: "What actually happened?",
        type: "TEXTAREA",
        required: true,
        helpText: "Facts and events, not who was at fault",
        order: 1,
      },
      {
        label: "Why was there a difference?",
        type: "TEXTAREA",
        required: false,
        helpText:
          "Causes in the process, tools or plan. Leave people's names out.",
        order: 2,
      },
      {
        label: "What should we do next time?",
        type: "TEXTAREA",
        required: true,
        placeholder: "One or two concrete changes",
        order: 3,
      },
    ],
  },
];

export async function bootstrapTemplates(prisma: PrismaClient) {
  for (const { id, ...data } of categories) {
    await prisma.templateCategory.upsert({
      where: { id },
      create: { id, ...data },
      update: data,
    });
  }
  for (const { id, fields, flowOnly, ...data } of templates) {
    const shared = { ...data, isPublic: !flowOnly, isDefault: !flowOnly };
    await prisma.feedbackTemplate.upsert({
      where: { id },
      create: { id, ...shared },
      update: shared,
    });
    // One transaction per template, holding an advisory lock keyed by the
    // template id: two overlapping bootstrap runs (the production workflow has
    // no concurrency group) would otherwise both miss a field and create it twice
    await prisma.$transaction(
      async tx => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))`;
        for (const { order, ...field } of fields) {
          const existing = await tx.templateField.findFirst({
            where: { templateId: id, order },
            select: { id: true },
          });
          if (existing) {
            await tx.templateField.update({
              where: { id: existing.id },
              data: {
                label: field.label,
                type: field.type,
                required: field.required,
                options: field.options,
                placeholder: field.placeholder ?? null,
                helpText: field.helpText ?? null,
              },
            });
          } else {
            await tx.templateField.create({
              data: { templateId: id, order, ...field },
            });
          }
        }
      },
      { timeout: 30_000 },
    );
  }
  return BOOTSTRAP_IDS;
}
