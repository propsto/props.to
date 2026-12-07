import type { ConversationStage } from "@prisma/client";

export type ConversationStageDefinition = {
  stage: ConversationStage;
  label: string;
  // Only org admins may record a step at this stage
  requiresAdmin: boolean;
  // Org owners and admins are mailed when a step at this stage is recorded
  notifiesAdmins: boolean;
  // How long a step at this stage counts toward a later step by default
  currentMonths: number;
};

// The escalation path, in order. The only place that names the stages: every
// ordering, label and gate elsewhere reads from here.
export const CONVERSATION_STAGES: readonly ConversationStageDefinition[] = [
  {
    stage: "DIRECT",
    label: "Direct feedback",
    requiresAdmin: false,
    notifiesAdmins: false,
    currentMonths: 3,
  },
  {
    stage: "REPEATED",
    label: "Repeated without change",
    requiresAdmin: false,
    notifiesAdmins: true,
    currentMonths: 6,
  },
  {
    stage: "FINAL",
    label: "Final conversation",
    requiresAdmin: true,
    notifiesAdmins: true,
    currentMonths: 12,
  },
];

export const STAGES: ConversationStage[] = CONVERSATION_STAGES.map(
  s => s.stage,
);

export const STAGE_LABELS = Object.fromEntries(
  CONVERSATION_STAGES.map(s => [s.stage, s.label]),
) as Record<ConversationStage, string>;

export function stageDefinition(
  stage: ConversationStage,
): ConversationStageDefinition {
  const definition = CONVERSATION_STAGES.find(s => s.stage === stage);
  if (!definition) throw new Error(`Unknown conversation stage: ${stage}`);
  return definition;
}

// Position on the escalation path, 0 for the first stage
export function stageOrder(stage: ConversationStage): number {
  return CONVERSATION_STAGES.indexOf(stageDefinition(stage));
}

export function stageLabel(stage: ConversationStage): string {
  return stageDefinition(stage).label;
}

// Stages a new step may take: the highest one reached and every later one.
// Callers pass the stages of current steps only, so once every step at a
// stage has expired an earlier stage is allowed again.
export function nextStages(reached: ConversationStage[]): ConversationStage[] {
  const highest = Math.max(-1, ...reached.map(stageOrder));
  return STAGES.filter(stage => stageOrder(stage) >= highest);
}

// Stored as UTC midnight, like every picked day: the UTC day of `from` plus
// the stage's months, kept on the last day of a shorter month (31 Jan + 3
// months is 30 Apr).
export function defaultCurrentUntil(
  stage: ConversationStage,
  from: Date,
): Date {
  const months = stageDefinition(stage).currentMonths;
  const year = from.getUTCFullYear();
  const month = from.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(from.getUTCDate(), lastDay)));
}

// A step counts toward a later step until its date has passed. Steps
// recorded before steps had a date stay current.
export function isStepCurrent(
  step: { currentUntil: Date | null },
  now: Date,
): boolean {
  return step.currentUntil === null || step.currentUntil > now;
}
