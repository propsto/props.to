import { beforeEach, describe, expect, it, vi } from "vitest";
import { notifyFeedbackGiver, notifyFeedbackRecipient } from "./feedback-email";

const repos = vi.hoisted(() => ({
  getFeedback: vi.fn(),
  getGroupAdminRecipients: vi.fn(),
  getUser: vi.fn(),
}));
const email = vi.hoisted(() => ({
  sendFeedbackReceivedEmail: vi.fn(),
  sendFeedbackResponseEmail: vi.fn(),
}));

vi.mock("@propsto/data/repos", () => repos);
vi.mock("@propsto/email", () => email);
vi.mock("@propsto/constants/server", () => ({
  constServer: { PROPSTO_APP_URL: "https://app.example.com" },
}));

const ana = {
  id: "ana",
  firstName: "Ana",
  email: "ana@acme.com",
  personalEmail: "ana@example.com",
  personalEmailVerified: new Date(),
};
const prop = {
  recipientId: "ana",
  fields: [],
  fieldsData: {},
  isAnonymous: false,
  feedbackType: "RECOGNITION",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("notifyFeedbackRecipient", () => {
  it("writes to the work address while the person is at the company", async () => {
    repos.getUser.mockResolvedValue({
      success: true,
      data: { ...ana, hostedDomain: "acme.com" },
    });
    await notifyFeedbackRecipient(prop);
    expect(email.sendFeedbackReceivedEmail.mock.calls[0]?.[0]).toBe(
      "ana@acme.com",
    );
  });

  it("writes to the personal email once they left the company", async () => {
    repos.getUser.mockResolvedValue({
      success: true,
      data: { ...ana, hostedDomain: null },
    });
    await notifyFeedbackRecipient(prop);
    expect(email.sendFeedbackReceivedEmail.mock.calls[0]?.[0]).toBe(
      "ana@example.com",
    );
  });
});

describe("notifyFeedbackGiver", () => {
  it("tells a giver who left their company at the personal email", async () => {
    repos.getFeedback.mockResolvedValue({
      success: true,
      data: {
        id: 7n,
        submitterId: "ana",
        visibility: "PUBLIC",
        user: { firstName: "Bo" },
      },
    });
    repos.getUser.mockResolvedValue({
      success: true,
      data: { ...ana, hostedDomain: null },
    });
    await notifyFeedbackGiver({ feedbackId: 7n, response: "THANKS" });
    expect(email.sendFeedbackResponseEmail.mock.calls[0]?.[0]).toBe(
      "ana@example.com",
    );
  });

  it("never tells the giver of anonymous feedback", async () => {
    repos.getFeedback.mockResolvedValue({
      success: true,
      data: { id: 7n, submitterId: "ana", visibility: "ANONYMOUS" },
    });
    await notifyFeedbackGiver({ feedbackId: 7n, response: "THANKS" });
    expect(email.sendFeedbackResponseEmail).not.toHaveBeenCalled();
  });
});
