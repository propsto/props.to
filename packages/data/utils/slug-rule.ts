import { isReservedSlug } from "@propsto/constants/other";

// Validate slug format
export function isValidSlugFormat(slug: string): boolean {
  // Must be 3-30 characters, lowercase alphanumeric and dashes, can't start/end with dash
  const slugRegex = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;
  return slugRegex.test(slug) && !slug.includes("--");
}

// Why a top-level slug (personal username, organization slug) can't be used, or
// null. Onboarding and the org settings both ask here.
export function slugRejection(slug: string): string | null {
  const normalized = slug.trim().toLowerCase();
  if (!isValidSlugFormat(normalized)) {
    return "Use 3 to 30 lowercase letters, numbers, and single hyphens, not starting or ending with a hyphen";
  }
  if (isReservedSlug(normalized)) return "This URL is reserved";
  return null;
}
