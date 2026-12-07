import { describe, expect, it } from "vitest";
import { suppressSmall } from "./distribution-report";

describe("suppressSmall", () => {
  it("nulls the count for a row with fewer than 5 members", () => {
    expect(
      suppressSmall([{ name: "Design", members: 4, withoutProps: 2 }]),
    ).toEqual([{ name: "Design", members: 4, withoutProps: null }]);
  });

  it("keeps the count for a row with 5 members", () => {
    expect(
      suppressSmall([{ name: "Sales", members: 5, withoutProps: 2 }]),
    ).toEqual([{ name: "Sales", members: 5, withoutProps: 2 }]);
  });

  it("honours a custom minimum", () => {
    expect(suppressSmall([{ members: 9, withoutProps: 1 }], 10)).toEqual([
      { members: 9, withoutProps: null },
    ]);
  });
});
