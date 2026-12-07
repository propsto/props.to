export type PairRow = { submitterId: string; userId: string; count: number };

export type PairStats = {
  pairs: number;
  oncePct: number;
  threePlusPct: number;
  reciprocalPct: number;
};

// Fewer pairs than this and the page shows no percentages
export const MIN_PAIRS_FOR_STATS = 20;

function pct(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 1000) / 10;
}

/**
 * Pair statistics for props between people. A pair is an unordered giver and
 * recipient; its size is the props exchanged in both directions, and it is
 * reciprocal when props went both ways. Percentages are rounded to one decimal.
 */
export function pairStats(rows: PairRow[]): PairStats {
  const pairs = new Map<string, { size: number; directions: Set<string> }>();
  for (const row of rows) {
    if (row.count <= 0 || row.submitterId === row.userId) continue;
    const [a, b] = [row.submitterId, row.userId].sort();
    const key = `${a}\u0000${b}`;
    const pair = pairs.get(key) ?? { size: 0, directions: new Set<string>() };
    pair.size += row.count;
    pair.directions.add(row.submitterId);
    pairs.set(key, pair);
  }

  const all = [...pairs.values()];
  return {
    pairs: all.length,
    oncePct: pct(all.filter(p => p.size === 1).length, all.length),
    threePlusPct: pct(all.filter(p => p.size >= 3).length, all.length),
    reciprocalPct: pct(
      all.filter(p => p.directions.size === 2).length,
      all.length,
    ),
  };
}
