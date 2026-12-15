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
      const questionIds = new Set<string>();
      questions.forEach((question, questionIndex) => {
        if (question.id === "q_rating" || questionIds.has(question.id)) {
          ctx.addIssue({
            code: "custom",
            path: [questionIndex, "id"],
            message: "Question ids must be unique and cannot use q_rating",
          });
        }
        questionIds.add(question.id);

        if (question.type === "text") return;
        const optionIds = new Set<string>();
        question.options.forEach((option, optionIndex) => {
          if (optionIds.has(option.id)) {
            ctx.addIssue({
              code: "custom",
              path: [questionIndex, "options", optionIndex, "id"],
              message: "Option ids must be unique within a question",
            });
          }
          optionIds.add(option.id);
        });
      });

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
        return words >= 25 && words <= 120;
      },
      { message: "Review must contain 25–120 words" },
    ),
});

export type GeneratedQuestions = z.infer<typeof generatedQuestionsSchema>;
export type GeneratedReviewSummary = z.infer<typeof reviewSummarySchema>;
