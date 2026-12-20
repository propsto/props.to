// Server action arguments come from the client as-is: only a plain string may
// reach a repo's id filter, never an object like { not: "" }
export function isId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 64;
}

/** An id the caller may leave out: absent, null and "" all pass */
export function isOptionalId(
  value: unknown,
): value is string | null | undefined {
  return value === undefined || value === null || value === "" || isId(value);
}

export function isIdList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isId);
}
