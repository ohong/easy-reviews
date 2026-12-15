import { describe, expect, test } from "bun:test";
import { finalizeQuestionSet } from "@/lib/ai/generate";
import { generatedQuestionsSchema } from "@/lib/ai/schemas";
import type { Question } from "@/lib/types";

const followups: Question[] = [
  { id: "q_stood_out", prompt: "What stood out?", type: "multi", options: [] },
  { id: "q_order", prompt: "What did you get?", type: "single", options: [] },
  { id: "q_more", prompt: "Anything else?", type: "text", optional: true },
];

describe("finalizeQuestionSet (B↔C contract)", () => {
  test("prepends exactly one rating question naming the business", () => {
    const qs = finalizeQuestionSet("Blue Bottle", "Coffee shop", followups);
    expect(qs.questions[0].type).toBe("rating");
    expect(qs.questions[0].prompt).toContain("Blue Bottle");
    expect(qs.questions.filter((q) => q.type === "rating")).toHaveLength(1);
  });

  test("drops any stray rating question the model emitted", () => {
    const withStray: Question[] = [
      { id: "q_extra_rating", prompt: "Rate it", type: "rating" },
      ...followups,
    ];
    const qs = finalizeQuestionSet("X", "Cafe", withStray);
    expect(qs.questions.filter((q) => q.type === "rating")).toHaveLength(1);
    expect(qs.questions[0].id).toBe("q_rating");
  });

  test("caps follow-ups at 4 (5 questions total max)", () => {
    const many: Question[] = Array.from({ length: 8 }, (_, i) => ({
      id: `q${i}`,
      prompt: `Q${i}`,
      type: "single" as const,
      options: [],
    }));
    const qs = finalizeQuestionSet("X", "Cafe", many);
    expect(qs.questions).toHaveLength(5);
    expect(qs.questions[0].type).toBe("rating");
  });

  test("preserves follow-up order and sets businessName + category", () => {
    const qs = finalizeQuestionSet("Joe's", "Pizza", followups);
    expect(qs.businessName).toBe("Joe's");
    expect(qs.category).toBe("Pizza");
    expect(qs.questions.slice(1).map((q) => q.id)).toEqual([
      "q_stood_out",
      "q_order",
      "q_more",
    ]);
  });

  test("rejects an incomplete model output", () => {
    expect(() => finalizeQuestionSet("X", "Cafe", followups.slice(0, 2))).toThrow(
      /3–4 follow-up/,
    );
    expect(() => finalizeQuestionSet("X", "Cafe", [])).toThrow(/3–4 follow-up/);
  });
});

const validGenerated = [
  {
    id: "q_order",
    prompt: "What did you get?",
    type: "single" as const,
    options: [{ id: "coffee", label: "Coffee" }],
  },
  {
    id: "q_stood_out",
    prompt: "What stood out?",
    type: "multi" as const,
    options: [{ id: "service", label: "Service" }],
  },
  {
    id: "q_more",
    prompt: "Anything else?",
    type: "text" as const,
    optional: true as const,
  },
];

describe("generatedQuestionsSchema", () => {
  test("accepts 3–4 usable follow-ups ending in optional text", () => {
    expect(generatedQuestionsSchema.safeParse({ questions: validGenerated }).success).toBe(
      true,
    );
    expect(
      generatedQuestionsSchema.safeParse({
        questions: [validGenerated[0], { ...validGenerated[0], id: "q_visit" }, ...validGenerated.slice(1)],
      }).success,
    ).toBe(true);
  });

  test("rejects too few follow-ups and choice questions without options", () => {
    expect(
      generatedQuestionsSchema.safeParse({ questions: validGenerated.slice(0, 2) })
        .success,
    ).toBe(false);
    expect(
      generatedQuestionsSchema.safeParse({
        questions: [{ ...validGenerated[0], options: [] }, ...validGenerated.slice(1)],
      }).success,
    ).toBe(false);
  });

  test("rejects non-optional, non-final, or extra text questions", () => {
    expect(
      generatedQuestionsSchema.safeParse({
        questions: [
          validGenerated[0],
          validGenerated[1],
          { ...validGenerated[2], optional: false },
        ],
      }).success,
    ).toBe(false);
    expect(
      generatedQuestionsSchema.safeParse({
        questions: [validGenerated[2], validGenerated[0], validGenerated[1]],
      }).success,
    ).toBe(false);
    expect(
      generatedQuestionsSchema.safeParse({
        questions: [validGenerated[0], validGenerated[2], validGenerated[2]],
      }).success,
    ).toBe(false);
  });

  test("requires exactly one multi-select question", () => {
    expect(
      generatedQuestionsSchema.safeParse({
        questions: [validGenerated[0], { ...validGenerated[0], id: "q_other" }, validGenerated[2]],
      }).success,
    ).toBe(false);
  });

  test("rejects duplicate or reserved question and option ids", () => {
    expect(
      generatedQuestionsSchema.safeParse({
        questions: [
          validGenerated[0],
          { ...validGenerated[1], id: validGenerated[0].id },
          validGenerated[2],
        ],
      }).success,
    ).toBe(false);
    expect(
      generatedQuestionsSchema.safeParse({
        questions: [
          { ...validGenerated[0], id: "q_rating" },
          validGenerated[1],
          validGenerated[2],
        ],
      }).success,
    ).toBe(false);
    expect(
      generatedQuestionsSchema.safeParse({
        questions: [
          {
            ...validGenerated[0],
            options: [
              { id: "coffee", label: "Coffee" },
              { id: "coffee", label: "Tea" },
            ],
          },
          validGenerated[1],
          validGenerated[2],
        ],
      }).success,
    ).toBe(false);
  });
});
