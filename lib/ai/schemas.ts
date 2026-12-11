import { z } from "zod";

/** Validators for the JSON the model emits via tool calls. */

export const optionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
});

const questionBase = {
  id: z.string().min(1),
  prompt: z.string().min(1),
  helpText: z.string().optional(),
};

const singleQuestionSchema = z.object({
  ...questionBase,
  type: z.literal("single"),
  options: z.array(optionSchema).min(1),
  optional: z.boolean().optional(),
});

const multiQuestionSchema = z.object({
  ...questionBase,
  type: z.literal("multi"),
  options: z.array(optionSchema).min(1),
  optional: z.boolean().optional(),
});

const textQuestionSchema = z.object({
  ...questionBase,
  type: z.literal("text"),
  optional: z.literal(true),
  options: z.never().optional(),
});

export const questionSchema = z.discriminatedUnion("type", [
  singleQuestionSchema,
  multiQuestionSchema,
  textQuestionSchema,
]);

export const generatedQuestionsSchema = z.object({
  questions: z
    .array(questionSchema)
    .min(3)
    .max(4)
    .superRefine((questions, ctx) => {
      const multiCount = questions.filter((q) => q.type === "multi").length;
      const textCount = questions.filter((q) => q.type === "text").length;
      if (multiCount !== 1) {
        ctx.addIssue({
          code: "custom",
          message: `Expected exactly one multi-select question, got ${multiCount}`,
        });
      }
      if (textCount !== 1) {
        ctx.addIssue({
          code: "custom",
          message: `Expected exactly one text question, got ${textCount}`,
        });
      }
      if (questions.at(-1)?.type !== "text") {
        ctx.addIssue({
          code: "custom",
          message: "The final question must be optional text",
        });
      }
    }),
});

export const reviewSummarySchema = z.object({
  summary: z.string(),
  themes: z.array(z.string()).default([]),
});

export const generatedReviewSchema = z.object({
  review: z
    .string()
    .trim()
    .refine(
      (review) => {
        const words = review.split(/\s+/).filter(Boolean).length;
        return words >= 40 && words <= 80;
      },
      { message: "Review must contain 40–80 words" },
    ),
});

export type GeneratedQuestions = z.infer<typeof generatedQuestionsSchema>;
export type GeneratedReviewSummary = z.infer<typeof reviewSummarySchema>;
