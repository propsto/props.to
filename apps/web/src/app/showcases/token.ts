import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string): Buffer =>
  createHash("sha256").update(value).digest();

// Whether the ?token= of a showcase link is the one set for it. The expected
// token lives only in an environment variable; unset means the page is off.
export function tokenMatches(
  given: string | string[] | undefined,
  expected: string | undefined,
): boolean {
  if (typeof given !== "string" || !expected) return false;
  return timingSafeEqual(digest(given), digest(expected));
}
