import { describe, expect, it } from "vitest";
import { isGiverSetNarrow } from "./giver-variety";

describe("isGiverSetNarrow", () => {
  it("flags props that come mostly from one or two givers", () => {
    expect(isGiverSetNarrow([23, 2])).toBe(true);
    expect(isGiverSetNarrow([2, 2, 1])).toBe(true);
  });

  it("does not flag a spread set of givers", () => {
    expect(isGiverSetNarrow([2, 2, 2, 2])).toBe(false);
  });

  it("does not flag fewer than five props", () => {
    expect(isGiverSetNarrow([4])).toBe(false);
    expect(isGiverSetNarrow([])).toBe(false);
  });
});
