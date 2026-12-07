// Groups or levels smaller than this are not broken out on the reports page:
// a count over a handful of people comes close to naming them.
export const MIN_REPORTED_MEMBERS = 5;

/**
 * Null the "without props" count on every row with fewer than `min` members.
 * The page renders a null count as "Fewer than 5 members".
 */
export function suppressSmall<T extends { members: number }>(
  rows: T[],
  min = MIN_REPORTED_MEMBERS,
): (T & { withoutProps: number | null })[] {
  return rows.map(row =>
    row.members < min
      ? { ...row, withoutProps: null }
      : (row as T & { withoutProps: number | null }),
  );
}
