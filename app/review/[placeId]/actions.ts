"use server";

import crypto from "node:crypto";
import { prepareInterview, getStoredBusiness } from "@/lib/services/interview";
import { getPlaceSummary } from "@/lib/places";
import { generateReview } from "@/lib/ai/generate";
import {
  assertOwner,
  saveReview,
  getReview,
  getReviewByIdempotencyKey,
  replaceReviewText,
  updateReviewText,
  markHandoffAttempted,
} from "@/lib/services/reviews";
import { getOptionalUserId } from "@/lib/auth-session";
import { generateReviewInputSchema } from "@/lib/validations";
import { createSingleFlight } from "@/lib/single-flight";
import type { InterviewAnswers, QuestionSet } from "@/lib/types";

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };
type SimpleResult = { ok: true } | { ok: false; error: string };

const runGenerate = createSingleFlight<Result<{ reviewId: string; text: string; rating: number }>>();
const runRegenerate = createSingleFlight<Result<{ text: string }>>();

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function ownerScope(userId: string | null, sessionId?: string): string | null {
  if (userId) return `u:${userId}`;
  if (sessionId) return `s:${sessionId}`;
  return null;
}

function buildGenerateKeys(input: {
  placeId: string;
  rating: number;
  answers: InterviewAnswers;
  userId: string | null;
  sessionId?: string;
  idempotencyKey?: string;
}): { persistedKey: string | null; flightKey: string } {
  const scope = ownerScope(input.userId, input.sessionId);
  if (input.idempotencyKey) {
    const scoped = `${scope ?? "anon"}:k:${input.idempotencyKey}`;
    return { persistedKey: scoped, flightKey: scoped };
  }
  const payloadHash = sha256(
    JSON.stringify({
      placeId: input.placeId,
      rating: input.rating,
      answers: input.answers,
    }),
  );
  if (scope) {
    const scoped = `${scope}:p:${payloadHash}`;
    return { persistedKey: scoped, flightKey: scoped };
  }
  return { persistedKey: null, flightKey: `anon:p:${payloadHash}` };
}

function friendly(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("ANTHROPIC_API_KEY"))
    return "Review generation isn't configured yet — the server is missing its Anthropic API key.";
  if (msg.includes("GOOGLE_API_KEY"))
    return "Business lookup isn't configured yet — the server is missing its Google API key.";
  if (msg === "Forbidden") return "You can't edit this review.";
  if (msg === "Not found") return "We couldn't find that review.";
  return fallback;
}

async function businessFor(placeId: string) {
  const stored = await getStoredBusiness(placeId);
  if (stored) return stored;
  const summary = await getPlaceSummary(placeId);
  return { name: summary.name, category: summary.category ?? "business" };
}

/** Fetch (or generate + cache) the interview for a business. */
export async function prepareInterviewAction(
  placeId: string,
): Promise<Result<{ questionSet: QuestionSet }>> {
  try {
    const { questionSet } = await prepareInterview(placeId);
    return { ok: true, questionSet };
  } catch (err) {
    return {
      ok: false,
      error: friendly(err, "Couldn’t load tailored questions. You can use quick questions instead."),
    };
  }
}

/** Generate the first review from the interview answers and persist it. */
export async function generateReviewAction(
  raw: unknown,
): Promise<Result<{ reviewId: string; text: string; rating: number }>> {
  const parsed = generateReviewInputSchema.safeParse(raw);
  if (!parsed.success)
    return { ok: false, error: "Check your rating and answers, then try again." };
  const { placeId, rating, answers, sessionId, idempotencyKey } = parsed.data;
  try {
    const userId = await getOptionalUserId();
    const owner = { userId, sessionId };
    const { persistedKey, flightKey } = buildGenerateKeys({
      placeId,
      rating,
      answers,
      userId,
      sessionId,
      idempotencyKey,
    });

    if (persistedKey) {
      const existing = await getReviewByIdempotencyKey(persistedKey);
      if (existing) {
        assertOwner(existing, owner);
        return {
          ok: true,
          reviewId: existing.id,
          text: existing.generatedText,
          rating: existing.rating,
        };
      }
    }

    return await runGenerate(flightKey, async () => {
      if (persistedKey) {
        const existing = await getReviewByIdempotencyKey(persistedKey);
        if (existing) {
          assertOwner(existing, owner);
          return {
            ok: true,
            reviewId: existing.id,
            text: existing.generatedText,
            rating: existing.rating,
          };
        }
      }

      const business = await businessFor(placeId);
      const text = await generateReview({ business, rating, answers });
      const row = await saveReview({
        placeId,
        rating,
        answers,
        generatedText: text,
        sessionId: sessionId ?? null,
        userId,
        idempotencyKey: persistedKey,
      });
      return { ok: true, reviewId: row.id, text: row.generatedText, rating: row.rating };
    });
  } catch (err) {
    return {
      ok: false,
      error: friendly(err, "We couldn’t make your draft. Your answers are still here. Try again."),
    };
  }
}

/** Produce a fresh take under the same constraints, replacing the stored text. */
export async function regenerateReviewAction(input: {
  reviewId: string;
  sessionId?: string;
  avoid?: string;
  idempotencyKey?: string;
}): Promise<Result<{ text: string }>> {
  try {
    const review = await getReview(input.reviewId);
    if (!review) return { ok: false, error: "We couldn't find that review." };
    const userId = await getOptionalUserId();
    const owner = { userId, sessionId: input.sessionId };
    assertOwner(review, owner);

    const trimmedKey = input.idempotencyKey?.trim();
    if (trimmedKey && review.lastRegenerateKey === trimmedKey) {
      return { ok: true, text: review.generatedText };
    }

    const avoid = input.avoid ?? review.finalText;
    const flightKey = trimmedKey
      ? `${review.id}:k:${trimmedKey}`
      : `${review.id}:a:${sha256(avoid)}`;

    return await runRegenerate(flightKey, async () => {
      const latest = await getReview(input.reviewId);
      if (!latest) return { ok: false, error: "We couldn't find that review." };
      assertOwner(latest, owner);
      if (trimmedKey && latest.lastRegenerateKey === trimmedKey) {
        return { ok: true, text: latest.generatedText };
      }

      const business = await businessFor(latest.placeId);
      const text = await generateReview({
        business,
        rating: latest.rating,
        answers: latest.answers,
        avoid,
      });
      await replaceReviewText(input.reviewId, text, owner, trimmedKey);
      return { ok: true, text };
    });
  } catch (err) {
    return {
      ok: false,
      error: friendly(err, "Couldn’t rephrase. Your draft is unchanged. Try again."),
    };
  }
}

/** Persist inline edits to the review text. */
export async function saveFinalTextAction(input: {
  reviewId: string;
  finalText: string;
  sessionId?: string;
}): Promise<SimpleResult> {
  try {
    const userId = await getOptionalUserId();
    await updateReviewText(input.reviewId, input.finalText.slice(0, 2000), {
      userId,
      sessionId: input.sessionId,
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: friendly(err, "Your changes couldn’t be saved. You can still copy the text."),
    };
  }
}

/** Best-effort funnel flag when the user taps "Copy & open Google". */
export async function markHandoffAttemptedAction(input: {
  reviewId: string;
  sessionId?: string;
}): Promise<SimpleResult> {
  try {
    const userId = await getOptionalUserId();
    await markHandoffAttempted(input.reviewId, { userId, sessionId: input.sessionId });
    return { ok: true };
  } catch {
    // Funnel analytics only — never block the handoff on this.
    return { ok: false, error: "" };
  }
}
