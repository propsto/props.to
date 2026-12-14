import { describe, expect, it } from "vitest";
import { reportable } from "./analytics";

describe("reportable", () => {
  it("drops showcase visits, whose URL carries the token", () => {
    for (const url of [
      "https://props.to/showcases/Cresteo?token=abc",
      "https://props.to/Showcases/cresteo?token=abc",
      "/showcases/Cresteo?token=abc",
      "https://props.to/showcases",
    ]) {
      expect(reportable({ url })).toBeNull();
    }
  });

  it("reports every other page unchanged", () => {
    for (const url of [
      "https://props.to/",
      "https://props.to/request-early-access?ref=x",
      "https://props.to/showcases-and-more",
    ]) {
      expect(reportable({ url })).toEqual({ url });
    }
  });
});
