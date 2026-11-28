import { describe, expect, it } from "vitest";
import { isEmbeddedWebView, isHostedDomainAllowed } from "./sign-in-guards";

describe("isHostedDomainAllowed", () => {
  it("allows everyone without an allow-list", () => {
    expect(isHostedDomainAllowed(undefined, "")).toBe(true);
    expect(isHostedDomainAllowed("gmail.com", undefined)).toBe(true);
  });
  it("matches listed domains, case and spaces ignored", () => {
    expect(isHostedDomainAllowed("Acme.com", " acme.com , other.io")).toBe(
      true,
    );
  });
  it("rejects unlisted and personal accounts", () => {
    expect(isHostedDomainAllowed("evil.com", "acme.com")).toBe(false);
    expect(isHostedDomainAllowed(undefined, "acme.com")).toBe(false);
  });
});

describe("isEmbeddedWebView", () => {
  it.each([
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Slack/23.10.10",
    "Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/118.0 Mobile Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/440.0]",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  ])("flags %s", ua => {
    expect(isEmbeddedWebView(ua)).toBe(true);
  });
  it.each([
    "",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/118.0 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
  ])("passes %s", ua => {
    expect(isEmbeddedWebView(ua)).toBe(false);
  });
});
