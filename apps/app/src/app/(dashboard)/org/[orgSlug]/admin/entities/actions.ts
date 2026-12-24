"use server";

import { isId } from "@/lib/is-id";
import { revalidatePath } from "next/cache";
import {
  type EntityFeedbackState,
  type LinkAudience,
  isValidSlugFormat,
} from "@propsto/data/shared";
import { cleanLinkInput } from "@/lib/link-input";
import { isLinkAudience } from "./link-audience";
import {
  withOrgAdmin,
  ok,
  fail,
  type ActionResult,
} from "@/server/with-org-admin";
import {
  createEntity,
  updateEntity,
  deleteEntity,
  getEntity,
  createEntityFeedbackLink,
  respondToEntityFeedback,
} from "@propsto/data/repos";

const MAX_NAME = 100;
const MAX_DESCRIPTION = 500;
const MAX_REPLY = 2000;

const ENTITY_FEEDBACK_STATES = [
  "RECEIVED",
  "CONSIDERING",
  "DONE",
  "WONT_DO",
] satisfies EntityFeedbackState[];

// Strips tags until none is left (a nested tag can rebuild one), then any
// stray angle bracket
function stripTags(input: string): string {
  let text = input;
  let previous;
  do {
    previous = text;
    text = text.replace(/<[^>]*>/g, "");
  } while (text !== previous);
  return text.replace(/[<>]/g, "").trim();
}

function isEntityFeedbackState(value: unknown): value is EntityFeedbackState {
  return (ENTITY_FEEDBACK_STATES as unknown[]).includes(value);
}

function cleanEntityInput(data: {
  name: string;
  slug: string;
  description?: string;
}): { name: string; slug: string; description: string | null } | string {
  const name = data.name.trim().slice(0, MAX_NAME);
  const slug = data.slug.trim().toLowerCase();
  if (!name) return "Name is required";
  if (!isValidSlugFormat(slug)) {
    return "Slug must be 3-30 lowercase letters, numbers or dashes";
  }
  const description = data.description?.trim().slice(0, MAX_DESCRIPTION);
  return { name, slug, description: description || null };
}

export async function createEntityAction(
  orgSlug: string,
  data: { name: string; slug: string; description?: string },
): Promise<ActionResult> {
  return withOrgAdmin(orgSlug, async ({ org, audit }) => {
    const input = cleanEntityInput(data);
    if (typeof input === "string") return fail(input);

    const result = await createEntity({
      organizationId: org.id,
      name: input.name,
      slug: input.slug,
      description: input.description ?? undefined,
    });
    if (!result.success) return fail(result.error, "Failed to create entity");

    await audit(
      "ENTITY_CREATED",
      { type: "entity", id: result.data.id },
      { name: input.name, slug: input.slug },
    );
    revalidatePath(`/org/${orgSlug}/admin/entities`);
    return ok();
  });
}

export async function updateEntityAction(
  orgSlug: string,
  entityId: string,
  data: { name: string; slug: string; description?: string },
): Promise<ActionResult> {
  return withOrgAdmin(orgSlug, async ({ org, audit }) => {
    if (!isId(entityId)) return fail("Entity not found");
    const input = cleanEntityInput(data);
    if (typeof input === "string") return fail(input);

    // The repo matches the id within the admin's org only
    const result = await updateEntity(entityId, org.id, input);
    if (!result.success) return fail(result.error, "Failed to update entity");

    await audit(
      "ENTITY_UPDATED",
      { type: "entity", id: entityId },
      { name: input.name, slug: input.slug },
    );
    revalidatePath(`/org/${orgSlug}/admin/entities`);
    return ok();
  });
}

// Deletes the entity with its links and feedback
export async function deleteEntityAction(
  orgSlug: string,
  entityId: string,
): Promise<ActionResult> {
  return withOrgAdmin(orgSlug, async ({ org, audit }) => {
    if (!isId(entityId)) return fail("Entity not found");
    const result = await deleteEntity(entityId, org.id);
    if (!result.success) return fail(result.error, "Failed to delete entity");

    await audit(
      "ENTITY_DELETED",
      { type: "entity", id: entityId },
      { name: result.data.name },
    );
    revalidatePath(`/org/${orgSlug}/admin/entities`);
    return ok();
  });
}

export async function createEntityLinkAction(
  orgSlug: string,
  entityId: string,
  data: {
    name: string;
    slug?: string;
    templateId: string;
    audience?: LinkAudience;
  },
): Promise<ActionResult> {
  return withOrgAdmin(orgSlug, async ({ org, audit }) => {
    if (!isId(entityId)) return fail("Entity not found");
    if (!isId(data.templateId)) return fail("Template not found");
    const entity = await getEntity(entityId, org.id);
    if (!entity.data) return fail("Entity not found");
    const audience = data.audience ?? "PUBLIC";
    if (!isLinkAudience(audience)) return fail("Invalid audience");

    const cleaned = cleanLinkInput({ name: data.name, slug: data.slug });
    if (!cleaned.success) return fail(cleaned.error);
    const name = cleaned.name!;
    const slug = cleaned.slug;

    // The repo refuses a template that is neither a default nor the org's
    const result = await createEntityFeedbackLink({
      entityId,
      organizationId: org.id,
      templateId: data.templateId,
      name,
      slug,
      audience,
    });
    if (!result.success) return fail(result.error, "Failed to create link");

    await audit(
      "ENTITY_LINK_CREATED",
      { type: "entity", id: entityId },
      { name, slug: result.data.slug, linkId: result.data.id, audience },
    );
    revalidatePath(`/org/${orgSlug}/admin/entities`);
    return ok();
  });
}

// The org's state and reply on one approved feedback item about an entity. The
// repo update only matches an approved item of this entity in the admin's org.
export async function respondToEntityFeedbackAction(
  orgSlug: string,
  entityId: string,
  feedbackId: string,
  data: { state: EntityFeedbackState; reply?: string | null },
): Promise<ActionResult> {
  return withOrgAdmin(orgSlug, async ({ userId, org, audit }) => {
    // Runtime input: a null entityId would match person and team feedback
    if (!isId(entityId)) return fail("Feedback not found");
    if (!/^\d{1,18}$/.test(feedbackId)) return fail("Feedback not found");
    if (!isEntityFeedbackState(data.state)) return fail("Invalid state");
    const reply = stripTags(data.reply ?? "").slice(0, MAX_REPLY) || null;

    const result = await respondToEntityFeedback(
      BigInt(feedbackId),
      entityId,
      org.id,
      { state: data.state, reply, responderId: userId },
    );
    if (!result.success) return fail("Feedback not found");

    await audit(
      "ENTITY_FEEDBACK_ANSWERED",
      { type: "feedback", id: feedbackId },
      { entityId, state: data.state },
    );
    revalidatePath(`/org/${orgSlug}/admin/entities/${entityId}`);
    // The giver's sent list shows the state and the reply
    revalidatePath("/feedback/sent");
    return ok();
  });
}
