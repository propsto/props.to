import { buildSystemPrompt, GeneratedFormOutputSchema } from "@propsto/forms";
import { describe, expect, it } from "vitest";

function formWith(type: string): unknown {
  return {
    name: "Peer feedback",
    fields: [{ label: "What did they do?", type, required: true }],
  };
}

describe("GeneratedFormOutputSchema", () => {
  it("rejects a 1-10 scale field", () => {
    expect(GeneratedFormOutputSchema.safeParse(formWith("SCALE")).success).toBe(
      false,
    );
  });

  it("accepts an open text field", () => {
    expect(
      GeneratedFormOutputSchema.safeParse(formWith("TEXTAREA")).success,
    ).toBe(true);
  });
});

describe("buildSystemPrompt", () => {
  const prompt = buildSystemPrompt(6);

  it("bars questions about personality", () => {
    expect(prompt).toContain("Never ask about personality or character");
  });

  it("caps the number of fields", () => {
    expect(prompt).toContain("Up to 6 fields");
  });

  it("does not offer the 1-10 scale", () => {
    expect(prompt).not.toContain("SCALE");
  });
});
