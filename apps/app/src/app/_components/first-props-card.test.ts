import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FeedbackLinkWithRelations } from "@propsto/data/repos/feedback-link";
import { countNamedProps, usablePersonalLink } from "./first-props-card";

const repos = vi.hoisted(() => ({
  getFeedbackForUser: vi.fn(),
  getUserFeedbackLinks: vi.fn(),
}));

vi.mock("@propsto/data/repos", () => repos);
vi.mock("@propsto/constants/server", () => ({
  constServer: { PROPSTO_APP_URL: "https://app.example.com" },
}));

const prop = (visibility: string): { visibility: string } => ({ visibility });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("countNamedProps", () => {
  it("counts named props that sit behind anonymous ones", async () => {
    // Newest approved row is anonymous, the three older ones are named
    const rows = [
      prop("ANONYMOUS"),
      prop("PRIVATE"),
      prop("PUBLIC"),
      prop("PRIVATE"),
    ];
    repos.getFeedbackForUser.mockImplementation(
      (_userId: string, opts: { skip: number; take: number }) =>
        Promise.resolve({
          success: true,
          data: {
            feedbacks: rows.slice(opts.skip, opts.skip + opts.take),
            total: rows.length,
          },
        }),
    );

    expect(await countNamedProps("user_1")).toBe(3);
  });

  it("pages past a full page of anonymous props", async () => {
    const rows = [
      ...Array.from({ length: 20 }, () => prop("ANONYMOUS")),
      prop("PRIVATE"),
    ];
    repos.getFeedbackForUser.mockImplementation(
      (_userId: string, opts: { skip: number; take: number }) =>
        Promise.resolve({
          success: true,
          data: {
            feedbacks: rows.slice(opts.skip, opts.skip + opts.take),
            total: rows.length,
          },
        }),
    );

    expect(await countNamedProps("user_1")).toBe(1);
    expect(repos.getFeedbackForUser).toHaveBeenCalledTimes(2);
  });

  it("returns 0 when the query fails", async () => {
    repos.getFeedbackForUser.mockResolvedValue({ success: false });
    expect(await countNamedProps("user_1")).toBe(0);
  });
});

describe("usablePersonalLink", () => {
  const now = new Date("2026-12-07T00:00:00Z");
  const link = (over: Partial<FeedbackLinkWithRelations>) =>
    ({
      id: "l",
      feedbackType: "RECOGNITION",
      expiresAt: null,
      maxResponses: null,
      responseCount: 0,
      ...over,
    }) as FeedbackLinkWithRelations;

  it("skips expired, full and anonymous links", () => {
    const good = link({ id: "good" });
    const picked = usablePersonalLink(
      [
        link({ id: "expired", expiresAt: new Date("2026-12-01T00:00:00Z") }),
        link({ id: "full", maxResponses: 5, responseCount: 5 }),
        link({ id: "anon", feedbackType: "ANONYMOUS" }),
        good,
      ],
      now,
    );
    expect(picked?.id).toBe("good");
  });

  it("returns undefined when no link qualifies", () => {
    expect(
      usablePersonalLink([link({ feedbackType: "ANONYMOUS" })], now),
    ).toBeUndefined();
  });
});
