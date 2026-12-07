import { describe, expect, it } from "vitest";
import { pairStats } from "./pair-stats";

describe("pairStats", () => {
  it("counts unordered pairs, their size and whether props went both ways", () => {
    expect(
      pairStats([
        { submitterId: "A", userId: "B", count: 1 },
        { submitterId: "B", userId: "A", count: 1 },
        { submitterId: "A", userId: "C", count: 3 },
        { submitterId: "D", userId: "E", count: 1 },
      ]),
    ).toEqual({
      pairs: 3,
      oncePct: 33.3,
      threePlusPct: 33.3,
      reciprocalPct: 33.3,
    });
  });

  it("returns zeros when there are no props", () => {
    expect(pairStats([])).toEqual({
      pairs: 0,
      oncePct: 0,
      threePlusPct: 0,
      reciprocalPct: 0,
    });
  });
});
