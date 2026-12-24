"use server";

import { isId, isOptionalId } from "@/lib/is-id";
import {
  type ConversationKind,
  type ConversationStage,
  defaultCurrentUntil,
  stageOrder,
} from "@propsto/data/shared";
import { revalidatePath } from "next/cache";
import {
  addConversationStep,
  attachFeedbackToConversation,
  createAuditLog,
  createConversation,
  getConversation,
  getMembershipByOrgSlug,
  getOrgMemberBySlug,
  resolveConversation,
} from "@propsto/data/repos";
import { auth } from "@/server/auth.server";
import { getOrgLayers } from "@/lib/org-layers";
import {
  canAddStage,
  getConversationAccess,
  type ConversationAccess,
} from "@/server/conversation-access";
import {
  notifyConversationSubject,
  notifyOrgAdminsOfEscalation,
} from "@/lib/conversation-email";
import { STAGES, STAGE_LABELS, personName } from "@/lib/conversation-labels";

export type StepPayload = {
  stage: string;
  sharedNote: string;
  internalNote?: string;
  reviewAt?: string; // YYYY-MM-DD from a date input, or empty
  currentUntil?: string; // YYYY-MM-DD from a date input, or empty
  consequence?: string;
  occurredOn?: string; // YYYY-MM-DD from a date input, or empty
  expectedChange?: string;
  supportOffered?: string;
  discussedLive?: boolean;
};

const KINDS: ConversationKind[] = ["PERFORMANCE", "CONDUCT"];

type Result = { success: true } | { success: false; error: string };

type Context = {
  actor: { id: string; name: string };
  org: { id: string; name: string };
  subject: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string;
  };
  access: ConversationAccess;
  orgSlug: string;
  memberSlug: string;
};

// The viewer, org and subject all come from the session and the URL parts,
// never from client-supplied ids. Only leads of the subject and org admins
// may write.
async function authorize(
  orgSlug: string,
  memberSlug: string,
): Promise<{ error: string } | { error: null; ctx: Context }> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Not authenticated" };
  if (typeof orgSlug !== "string" || typeof memberSlug !== "string") {
    return { error: "Not authorized" };
  }
  const membership = await getMembershipByOrgSlug(session.user.id, orgSlug);
  if (!membership.success || !membership.data) {
    return { error: "Not authorized" };
  }
  const org = membership.data.organization;
  const layers = await getOrgLayers(org.id);
  if (!layers.conversations) {
    return { error: "Conversations are turned off for this organization" };
  }
  const member = await getOrgMemberBySlug(org.id, memberSlug);
  if (!member.success || !member.data) return { error: "Member not found" };
  const subject = member.data.user;
  const access = await getConversationAccess(
    session.user.id,
    org.id,
    subject.id,
  );
  if (!access.canWrite) return { error: "Not authorized" };
  return {
    error: null,
    ctx: {
      actor: {
        id: session.user.id,
        name:
          `${session.user.firstName ?? ""} ${session.user.lastName ?? ""}`.trim() ||
          session.user.email ||
          "A lead",
      },
      org: { id: org.id, name: org.name },
      subject,
      access,
      orgSlug,
      memberSlug,
    },
  };
}

type CleanStep = {
  stage: ConversationStage;
  sharedNote: string;
  internalNote: string | null;
  reviewAt: Date | null;
  currentUntil: Date;
  consequence: string | null;
  occurredOn: Date | null;
  expectedChange: string | null;
  supportOffered: string | null;
  discussedLive: boolean | null;
};

// Stored as UTC midnight of the picked day; every display formats in UTC.
// A day that does not exist (2026-02-30) is refused, not rolled over.
function parseDay(value: string | undefined): Date | null | undefined {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const day = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(day.getTime())) return undefined;
  return day.toISOString().slice(0, 10) === value ? day : undefined;
}

function parseStep(
  payload: StepPayload,
  access: ConversationAccess,
): { error: string } | { error: null; step: CleanStep } {
  const stage = STAGES.find(s => s === payload.stage);
  if (!stage) return { error: "Invalid stage" };
  if (!canAddStage(access, stage)) {
    return {
      error: `Only an organization admin can record the step "${STAGE_LABELS[stage]}"`,
    };
  }
  const sharedNote = payload.sharedNote.trim();
  if (!sharedNote) return { error: "What the member hears is required" };
  const reviewAt = parseDay(payload.reviewAt);
  if (reviewAt === undefined) return { error: "Invalid review date" };
  const pickedUntil = parseDay(payload.currentUntil);
  if (pickedUntil === undefined) return { error: "Invalid current-until date" };
  // A step that is no longer current the moment it is recorded never counts
  if (pickedUntil && pickedUntil.getTime() <= Date.now()) {
    return { error: "The current-until date must be after today" };
  }
  const currentUntil = pickedUntil ?? defaultCurrentUntil(stage, new Date());
  const occurredOn = parseDay(payload.occurredOn);
  if (occurredOn === undefined) return { error: "Invalid date it happened" };
  // The picked day is the lead's local day: allow it while it has started in
  // the earliest time zone (UTC+14)
  if (occurredOn && occurredOn.getTime() > Date.now() + 14 * 60 * 60 * 1000) {
    return { error: "The date it happened cannot be in the future" };
  }
  const expectedChange = payload.expectedChange?.trim() || null;
  if (!expectedChange && stageOrder(stage) > 0) {
    return {
      error: `The change expected is required from the step "${STAGE_LABELS[STAGES[1]]}" on`,
    };
  }
  return {
    error: null,
    step: {
      stage,
      sharedNote,
      internalNote: payload.internalNote?.trim() || null,
      reviewAt,
      currentUntil,
      consequence: payload.consequence?.trim() || null,
      occurredOn,
      expectedChange,
      supportOffered: payload.supportOffered?.trim() || null,
      discussedLive:
        typeof payload.discussedLive === "boolean"
          ? payload.discussedLive
          : null,
    },
  };
}

// A conversation id from the client only counts if it is about this subject
async function loadOwnConversation(ctx: Context, conversationId: string) {
  if (!isId(conversationId)) return null;
  const result = await getConversation(conversationId, ctx.org.id);
  if (
    !result.success ||
    !result.data ||
    result.data.subjectUserId !== ctx.subject.id
  ) {
    return null;
  }
  return result.data;
}

async function notify(ctx: Context, step: CleanStep): Promise<void> {
  await notifyConversationSubject({
    subject: ctx.subject,
    orgName: ctx.org.name,
    stage: step.stage,
    reviewAt: step.reviewAt,
    hasConsequence: Boolean(step.consequence),
  });
  await notifyOrgAdminsOfEscalation({
    organizationId: ctx.org.id,
    orgName: ctx.org.name,
    orgSlug: ctx.orgSlug,
    memberName: personName(ctx.subject),
    memberSlug: ctx.memberSlug,
    subjectId: ctx.subject.id,
    ownerId: ctx.actor.id,
    ownerName: ctx.actor.name,
    stage: step.stage,
  });
}

function pagePath(ctx: Context): string {
  return `/org/${ctx.orgSlug}/people/${ctx.memberSlug}/conversations`;
}

export async function openConversationAction(
  orgSlug: string,
  memberSlug: string,
  input: {
    kind: string;
    valueId: string | null;
    standard?: string;
    step: StepPayload;
  },
): Promise<Result> {
  const authz = await authorize(orgSlug, memberSlug);
  if (authz.error !== null) return { success: false, error: authz.error };
  const { ctx } = authz;
  // Honest mistakes and reports for HR are triaged out in the dialog; only
  // these two kinds are ever recorded
  const kind = KINDS.find(k => k === input.kind);
  if (!kind) {
    return { success: false, error: "Pick what this conversation is about" };
  }
  const parsed = parseStep(input.step, ctx.access);
  if (parsed.error !== null) return { success: false, error: parsed.error };
  const standard = input.standard?.trim() || null;
  if (
    kind === "PERFORMANCE" &&
    (!parsed.step.supportOffered || !parsed.step.reviewAt)
  ) {
    return {
      success: false,
      error:
        "Skill or performance conversations need the support offered and a review date",
    };
  }
  if (kind === "CONDUCT" && !input.valueId && !standard) {
    return {
      success: false,
      error:
        "Conduct conversations need the value or written standard that was breached",
    };
  }

  if (!isOptionalId(input.valueId)) {
    return { success: false, error: "Value not found" };
  }

  const result = await createConversation({
    organizationId: ctx.org.id,
    subjectUserId: ctx.subject.id,
    openedById: ctx.actor.id,
    kind,
    valueId: input.valueId || null,
    standard,
    firstStep: parsed.step,
  });
  if (!result.success) {
    return { success: false, error: result.error ?? "Could not open" };
  }

  await createAuditLog({
    organizationId: ctx.org.id,
    actorId: ctx.actor.id,
    action: "CONVERSATION_OPENED",
    resourceType: "conversation",
    resourceId: result.data.id,
    details: { subjectId: ctx.subject.id, stage: parsed.step.stage },
  });
  await notify(ctx, parsed.step);
  revalidatePath(pagePath(ctx));
  return { success: true };
}

export async function addStepAction(
  orgSlug: string,
  memberSlug: string,
  conversationId: string,
  payload: StepPayload,
): Promise<Result> {
  const authz = await authorize(orgSlug, memberSlug);
  if (authz.error !== null) return { success: false, error: authz.error };
  const { ctx } = authz;
  const parsed = parseStep(payload, ctx.access);
  if (parsed.error !== null) return { success: false, error: parsed.error };
  if (!(await loadOwnConversation(ctx, conversationId))) {
    return { success: false, error: "Conversation not found" };
  }

  const result = await addConversationStep(conversationId, ctx.org.id, {
    ...parsed.step,
    ownerId: ctx.actor.id,
  });
  if (!result.success) {
    return { success: false, error: result.error ?? "Could not add step" };
  }

  await createAuditLog({
    organizationId: ctx.org.id,
    actorId: ctx.actor.id,
    action: "CONVERSATION_STEP_ADDED",
    resourceType: "conversation",
    resourceId: conversationId,
    details: { subjectId: ctx.subject.id, stage: parsed.step.stage },
  });
  await notify(ctx, parsed.step);
  revalidatePath(pagePath(ctx));
  return { success: true };
}

export async function attachEvidenceAction(
  orgSlug: string,
  memberSlug: string,
  conversationId: string,
  feedbackId: string,
): Promise<Result> {
  const authz = await authorize(orgSlug, memberSlug);
  if (authz.error !== null) return { success: false, error: authz.error };
  const { ctx } = authz;
  if (!/^\d{1,18}$/.test(feedbackId)) {
    return { success: false, error: "Feedback not found" };
  }
  if (!(await loadOwnConversation(ctx, conversationId))) {
    return { success: false, error: "Conversation not found" };
  }

  const result = await attachFeedbackToConversation(
    conversationId,
    ctx.org.id,
    BigInt(feedbackId),
  );
  if (!result.success) {
    return { success: false, error: result.error ?? "Could not attach" };
  }
  revalidatePath(pagePath(ctx));
  return { success: true };
}

export async function resolveConversationAction(
  orgSlug: string,
  memberSlug: string,
  conversationId: string,
): Promise<Result> {
  const authz = await authorize(orgSlug, memberSlug);
  if (authz.error !== null) return { success: false, error: authz.error };
  const { ctx } = authz;
  if (!(await loadOwnConversation(ctx, conversationId))) {
    return { success: false, error: "Conversation not found" };
  }

  const result = await resolveConversation(conversationId, ctx.org.id);
  if (!result.success) {
    return { success: false, error: result.error ?? "Could not resolve" };
  }

  await createAuditLog({
    organizationId: ctx.org.id,
    actorId: ctx.actor.id,
    action: "CONVERSATION_RESOLVED",
    resourceType: "conversation",
    resourceId: conversationId,
    details: { subjectId: ctx.subject.id },
  });
  revalidatePath(pagePath(ctx));
  return { success: true };
}
