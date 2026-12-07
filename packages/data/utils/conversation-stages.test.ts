import { describe, expect, it } from "vitest";
import {
  CONVERSATION_STAGES,
  STAGES,
  defaultCurrentUntil,
  isStepCurrent,
  nextStages,
  stageDefinition,
  stageLabel,
  stageOrder,
} from "./conversation-stages";

describe("conversation stages", () => {
  it("orders the stages along the escalation path", () => {
    expect(STAGES).toEqual(["DIRECT", "REPEATED", "FINAL"]);
    expect(STAGES.map(stageOrder)).toEqual([0, 1, 2]);
  });

  it("labels every stage", () => {
    for (const { stage } of CONVERSATION_STAGES) {
      expect(stageLabel(stage)).not.toBe("");
    }
    expect(stageLabel("REPEATED")).toBe("Repeated without change");
  });

  it("gates only the last stage to admins and mails admins from the second on", () => {
    expect(STAGES.filter(s => stageDefinition(s).requiresAdmin)).toEqual([
      "FINAL",
    ]);
    expect(STAGES.filter(s => stageDefinition(s).notifiesAdmins)).toEqual([
      "REPEATED",
      "FINAL",
    ]);
  });
});

describe("nextStages", () => {
  it("offers every stage before any step", () => {
    expect(nextStages([])).toEqual(["DIRECT", "REPEATED", "FINAL"]);
  });

  it("offers the highest stage reached and every later one", () => {
    expect(nextStages(["DIRECT"])).toEqual(["DIRECT", "REPEATED", "FINAL"]);
    expect(nextStages(["DIRECT", "REPEATED"])).toEqual(["REPEATED", "FINAL"]);
    expect(nextStages(["FINAL"])).toEqual(["FINAL"]);
  });

  it("uses the highest stage, not the latest one", () => {
    expect(nextStages(["REPEATED", "DIRECT"])).toEqual(["REPEATED", "FINAL"]);
  });
});

describe("defaultCurrentUntil", () => {
  it("adds 3, 6 or 12 months by stage, at UTC midnight", () => {
    const from = new Date("2026-12-07T15:30:00Z");
    expect(defaultCurrentUntil("DIRECT", from)).toEqual(
      new Date("2027-03-07T00:00:00Z"),
    );
    expect(defaultCurrentUntil("REPEATED", from)).toEqual(
      new Date("2027-06-07T00:00:00Z"),
    );
    expect(defaultCurrentUntil("FINAL", from)).toEqual(
      new Date("2027-12-07T00:00:00Z"),
    );
  });

  it("keeps the last day of a shorter month", () => {
    expect(
      defaultCurrentUntil("DIRECT", new Date("2026-11-30T08:00:00Z")),
    ).toEqual(new Date("2027-02-28T00:00:00Z"));
  });
});

describe("isStepCurrent", () => {
  const now = new Date("2026-12-07T12:00:00Z");

  it("keeps a step without a date current", () => {
    expect(isStepCurrent({ currentUntil: null }, now)).toBe(true);
  });

  it("is current until the date has passed", () => {
    expect(
      isStepCurrent({ currentUntil: new Date("2026-12-08T00:00:00Z") }, now),
    ).toBe(true);
    expect(
      isStepCurrent({ currentUntil: new Date("2026-12-07T00:00:00Z") }, now),
    ).toBe(false);
  });
});
