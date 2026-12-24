"use server";

import { auth } from "@/server/auth.server";
import {
  isSlugAvailable,
  isSlugAvailableExcludingOrg,
  updateOrganizationSlug,
  auditHelpers,
} from "@propsto/data/repos";
import { revalidatePath } from "next/cache";
import { slugRejection } from "@propsto/data/shared";
import { checkSlugCheckRateLimit } from "@propsto/data";
import { createLogger } from "@propsto/logger";
import {
  withOrgAdmin,
  ok,
  fail,
  type ActionResult,
} from "@/server/with-org-admin";

const logger = createLogger("app:org-settings");

export async function checkSlugAvailability(
  slug: string,
): Promise<{ available: boolean; error?: string }> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { available: false, error: "Not authenticated" };
    }

    // Rate limit check for slug availability
    const rateLimitResult = await checkSlugCheckRateLimit();
    if (!rateLimitResult.success) {
      return {
        available: false,
        error: "Too many requests. Please try again.",
      };
    }

    if (typeof slug !== "string") {
      return { available: false, error: "Invalid URL" };
    }
    const rejection = slugRejection(slug);
    if (rejection) return { available: false, error: rejection };

    // Check if slug exists (globally scoped), normalized as updateOrgSlug does
    const availableResult = await isSlugAvailable(
      slug.trim().toLowerCase(),
      "GLOBAL",
    );
    if (!availableResult.success) {
      return { available: false, error: "Failed to check availability" };
    }

    if (!availableResult.data) {
      return { available: false, error: "This URL is already taken" };
    }

    return { available: true };
  } catch (error) {
    logger("Failed to check slug availability:", error);
    return { available: false, error: "Failed to check availability" };
  }
}

export async function updateOrgSlug(
  currentSlug: string,
  newSlug: string,
): Promise<ActionResult<{ newSlug: string }>> {
  try {
    return await withOrgAdmin(currentSlug, async ({ userId, org, role }) => {
      // Only owners can change the slug; the role comes from the DB, not the JWT
      if (role !== "OWNER") {
        return fail("Only organization owners can change the URL");
      }

      // Validate new slug
      if (typeof newSlug !== "string") return fail("Invalid URL");
      const rejection = slugRejection(newSlug);
      if (rejection) return fail(rejection);

      const normalizedSlug = newSlug.trim().toLowerCase();

      // Check availability (excluding current org's slug)
      const availableResult = await isSlugAvailableExcludingOrg(
        normalizedSlug,
        currentSlug,
      );
      if (!availableResult.success) {
        return fail("Failed to check availability");
      }
      if (!availableResult.data) {
        return fail("This URL is already taken");
      }

      // Update the slug
      const updateResult = await updateOrganizationSlug(
        currentSlug,
        normalizedSlug,
      );
      if (!updateResult.success || !updateResult.data) {
        return fail("Organization not found");
      }

      // Log the audit event
      await auditHelpers.logOrgUrlChange(
        org.id,
        userId,
        currentSlug,
        normalizedSlug,
      );

      // Revalidate old and new paths
      revalidatePath(`/org/${currentSlug}`, "layout");
      revalidatePath(`/org/${normalizedSlug}`, "layout");

      return ok({ newSlug: normalizedSlug });
    });
  } catch (error) {
    logger("Failed to update org slug:", error);
    return fail("Failed to update URL");
  }
}
