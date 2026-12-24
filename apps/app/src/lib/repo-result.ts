type RepoResult = { success: boolean; data?: unknown; error?: string };
type Loaded<R> =
  Extract<R, { success: true }> extends { data: infer T } ? T : never;

/**
 * The data of a read the page is about. A failed read throws, so the error
 * page shows instead of an empty list that says "there is nothing here".
 */
export function mustLoad<R extends RepoResult>(result: R): Loaded<R> {
  if (!result.success) {
    throw new Error(result.error ?? "Could not load this page");
  }
  return result.data as Loaded<R>;
}

/** The data of an extra the page can do without: a failed read hides it. */
export function loadOr<R extends RepoResult, F>(
  result: R | null | undefined,
  fallback: F,
): Loaded<R> | F {
  return result?.success ? (result.data as Loaded<R>) : fallback;
}
