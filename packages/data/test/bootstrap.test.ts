import { describe, expect, it } from "vitest";
import { BOOTSTRAP_IDS, bootstrapTemplates } from "../bootstrap";
import { db } from "../db";

describe("bootstrapTemplates", () => {
  it("reconciles Quick Props fields by order and keeps the first field's id", async () => {
    // The production shape before the two prompts: one Quick Props field
    await db.templateCategory.create({
      data: { id: BOOTSTRAP_IDS.recognitionCategory, name: "Recognition" },
    });
    await db.feedbackTemplate.create({
      data: {
        id: BOOTSTRAP_IDS.propsTemplate,
        name: "Quick Props",
        categoryId: BOOTSTRAP_IDS.recognitionCategory,
      },
    });
    const old = await db.templateField.create({
      data: {
        templateId: BOOTSTRAP_IDS.propsTemplate,
        label: "What do you appreciate about this person?",
        type: "TEXTAREA",
        required: true,
        order: 0,
      },
    });

    await bootstrapTemplates(db);
    await bootstrapTemplates(db);

    const fields = await db.templateField.findMany({
      where: { templateId: BOOTSTRAP_IDS.propsTemplate },
      orderBy: { order: "asc" },
    });
    expect(fields).toHaveLength(2);
    expect(fields[0]).toMatchObject({
      id: old.id,
      label: "What did they do?",
      required: true,
    });
    expect(fields[0]?.helpText).toMatch(/^Example: /);
    expect(fields[1]).toMatchObject({
      label: "What did it change for you?",
      required: false,
      helpText: null,
    });
  });

  it("creates every default template's fields once on an empty database", async () => {
    await bootstrapTemplates(db);
    const before = await db.templateField.count();
    await bootstrapTemplates(db);
    expect(await db.templateField.count()).toBe(before);
    expect(
      await db.templateField.count({
        where: { templateId: BOOTSTRAP_IDS.propsTemplate },
      }),
    ).toBe(2);
  });

  it("creates each field once when two runs overlap", async () => {
    await Promise.all([bootstrapTemplates(db), bootstrapTemplates(db)]);
    const orders = await db.templateField.findMany({
      where: { templateId: BOOTSTRAP_IDS.propsTemplate },
      select: { order: true },
      orderBy: { order: "asc" },
    });
    expect(orders.map(f => f.order)).toEqual([0, 1]);
  });
});
