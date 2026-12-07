// A recipient's givers are "narrow" when enough props exist to judge and most
// come from one or two people. Both thresholds are defaults, not evidence-backed
// cut-offs: adjust them freely.
export const MIN_PROPS_FOR_VARIETY = 5;
export const TOP_TWO_SHARE_THRESHOLD = 0.75;

export function isGiverSetNarrow(counts: number[]): boolean {
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total < MIN_PROPS_FOR_VARIETY) {
    return false;
  }
  const [first = 0, second = 0] = [...counts].sort((a, b) => b - a);
  return first + second >= total * TOP_TWO_SHARE_THRESHOLD;
}
