import { describe, expect, it } from "vitest";
import { tokenMatches } from "./token";

describe("tokenMatches", () => {
  it("opens only for the exact token", () => {
    expect(tokenMatches("s3cret-token", "s3cret-token")).toBe(true);
    expect(tokenMatches("s3cret-toke", "s3cret-token")).toBe(false);
    expect(tokenMatches("S3CRET-TOKEN", "s3cret-token")).toBe(false);
  });

  it("stays shut with no token in the link or none configured", () => {
    expect(tokenMatches(undefined, "s3cret-token")).toBe(false);
    expect(tokenMatches(["s3cret-token"], "s3cret-token")).toBe(false);
    expect(tokenMatches("", "")).toBe(false);
    expect(tokenMatches("anything", undefined)).toBe(false);
  });
});
