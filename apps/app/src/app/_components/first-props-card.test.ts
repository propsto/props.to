import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FeedbackLinkWithRelations } from "@propsto/data/repos/feedback-link";
import {
  countNamedProps,
  isUsableLink,
  usablePersonalLink,
} from "./first-props-card";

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

  it("pages past more than 100 anonymous props", async () => {
    const rows = [
      ...Array.from({ length: 105 }, () => prop("ANONYMOUS")),
      prop("PRIVATE"),
      prop("PRIVATE"),
      prop("PUBLIC"),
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
    expect(repos.getFeedbackForUser).toHaveBeenCalledTimes(6);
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
      visibility: "PRIVATE",
      expiresAt: null,
      maxResponses: null,
      responseCount: 0,
      ...over,
    }) as FeedbackLinkWithRelations;
  const serve = (rows: FeedbackLinkWithRelations[]) =>
    repos.getUserFeedbackLinks.mockImplementation(
      (_userId: string, opts: { skip: number; take: number }) =>
        Promise.resolve({
          success: true,
          data: {
            links: rows.slice(opts.skip, opts.skip + opts.take),
            total: rows.length,
          },
        }),
    );

  it("skips expired, full and anonymous links", () => {
    expect(
      isUsableLink(link({ expiresAt: new Date("2026-12-01T00:00:00Z") }), now),
    ).toBe(false);
    expect(isUsableLink(link({ maxResponses: 5, responseCount: 5 }), now)).toBe(
      false,
    );
    expect(isUsableLink(link({ feedbackType: "ANONYMOUS" }), now)).toBe(false);
    expect(isUsableLink(link({ visibility: "ANONYMOUS" }), now)).toBe(false);
    expect(isUsableLink(link({}), now)).toBe(true);
  });

  it("finds a usable link behind a full page of unusable ones", async () => {
    serve([
      ...Array.from({ length: 25 }, (_, i) =>
        link({ id: `anon-${i}`, visibility: "ANONYMOUS" }),
      ),
      link({ id: "good" }),
    ]);
    expect((await usablePersonalLink("user_1", now))?.id).toBe("good");
    expect(repos.getUserFeedbackLinks).toHaveBeenCalledTimes(2);
  });

  it("returns undefined when no link qualifies", async () => {
    serve([link({ feedbackType: "ANONYMOUS" })]);
    expect(await usablePersonalLink("user_1", now)).toBeUndefined();
  });
});
