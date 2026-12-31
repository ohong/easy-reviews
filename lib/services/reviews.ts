import "server-only";
import { and, desc, eq, isNull, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { businesses, reviews } from "@/lib/db/schema";
import type { InterviewAnswers } from "@/lib/types";

export interface Owner {
  userId?: string | null;
  sessionId?: string | null;
}

export interface SaveReviewInput {
  placeId: string;
  rating: number;
  answers: InterviewAnswers;
  generatedText: string;
  sessionId?: string | null;
  userId?: string | null;
  idempotencyKey?: string | null;
}

export async function getReviewByIdempotencyKey(idempotencyKey: string) {
  const [row] = await db
    .select()
    .from(reviews)
    .where(eq(reviews.idempotencyKey, idempotencyKey))
    .limit(1);
  return row ?? null;
}

export async function saveReview(input: SaveReviewInput) {
  const values = {
    placeId: input.placeId,
    rating: input.rating,
    answers: input.answers,
    generatedText: input.generatedText,
    finalText: input.generatedText,
    sessionId: input.sessionId ?? null,
    userId: input.userId ?? null,
    idempotencyKey: input.idempotencyKey ?? null,
  };

  if (input.idempotencyKey) {
    const [inserted] = await db
      .insert(reviews)
      .values(values)
      .onConflictDoNothing({ target: reviews.idempotencyKey })
      .returning();
    if (inserted) return inserted;

    const existing = await getReviewByIdempotencyKey(input.idempotencyKey);
    if (existing) return existing;
    throw new Error("Failed to persist review");
  }

  const [row] = await db.insert(reviews).values(values).returning();
  return row;
}

export async function getReview(id: string) {
  const [row] = await db
    .select()
    .from(reviews)
    .where(eq(reviews.id, id))
    .limit(1);
  return row ?? null;
}

/**
 * Ownership check — runs inside every mutation (Server Actions are public POST
 * endpoints). Owned reviews are gated by user id; anonymous ones by session id.
 */
export function assertOwner(row: typeof reviews.$inferSelect, owner: Owner): void {
  if (row.userId) {
    if (!owner.userId || owner.userId !== row.userId)
      throw new Error("Forbidden");
  } else if (!owner.sessionId || owner.sessionId !== row.sessionId) {
    throw new Error("Forbidden");
  }
}

/** An older save can arrive while a newer rephrase is still generating. */
export async function updateReviewText(
  id: string,
  text: string,
  revision: number,
  owner: Owner,
  source: "edit" | "rephrase",
  regenerateKey?: string,
) {
  const row = await getReview(id);
  if (!row) throw new Error("Not found");
  assertOwner(row, owner);
  const { changes } = await db
    .update(reviews)
    .set({
      generatedText: source === "rephrase" ? text : undefined,
      finalText: text,
      textRevision: revision,
      lastRegenerateKey: source === "rephrase" ? regenerateKey ?? null : undefined,
      updatedAt: new Date(),
    })
    .where(and(eq(reviews.id, id), lt(reviews.textRevision, revision)));
  if (changes === 1) return true;
  // A retry of an already committed edit is a success, but a stale write is not.
  if (source !== "edit") return false;
  const current = await getReview(id);
  return current?.textRevision === revision && current.finalText === text;
}

export async function markHandoffAttempted(id: string, owner: Owner) {
  const row = await getReview(id);
  if (!row) throw new Error("Not found");
  assertOwner(row, owner);
  if (row.handoffAttempted) return;
  await db
    .update(reviews)
    .set({ handoffAttempted: true, updatedAt: new Date() })
    .where(eq(reviews.id, id));
}

/**
 * Idempotent delete: deleting an already-deleted review succeeds cleanly
 * instead of throwing a timing-dependent "Not found" on concurrent retries,
 * while still strictly enforcing ownership when the row exists.
 */
export async function deleteReview(id: string, owner: Owner) {
  const row = await getReview(id);
  if (!row) return;
  assertOwner(row, owner);
  const ownerWhere = row.userId
    ? and(eq(reviews.id, id), eq(reviews.userId, row.userId))
    : and(eq(reviews.id, id), isNull(reviews.userId), eq(reviews.sessionId, row.sessionId!));
  await db.delete(reviews).where(ownerWhere);
}

export interface HistoryItem {
  id: string;
  placeId: string;
  businessName: string;
  rating: number;
  finalText: string;
  handoffAttempted: boolean;
  createdAt: Date;
}

export async function getHistoryForUser(userId: string): Promise<HistoryItem[]> {
  const rows = await db
    .select({
      id: reviews.id,
      placeId: reviews.placeId,
      rating: reviews.rating,
      finalText: reviews.finalText,
      handoffAttempted: reviews.handoffAttempted,
      createdAt: reviews.createdAt,
      businessName: businesses.name,
    })
    .from(reviews)
    .innerJoin(businesses, eq(reviews.placeId, businesses.placeId))
    .where(eq(reviews.userId, userId))
    .orderBy(desc(reviews.createdAt));
  return rows.map((r) => ({ ...r, businessName: r.businessName ?? "Unknown" }));
}

/** Fast-follow: attach a signed-out session's reviews to a user on sign-up. */
export async function claimAnonymousReviews(sessionId: string, userId: string) {
  if (!sessionId) return;
  await db
    .update(reviews)
    .set({ userId, updatedAt: new Date() })
    .where(and(eq(reviews.sessionId, sessionId), isNull(reviews.userId)));
}
