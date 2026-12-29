# Idempotency Audit — `easy-reviews`

Date: 2026-12-29
Branch: `fix/idempotency-2026-12-29`

## Scope Summary

- **Webhooks (Stripe, GitHub, auth callbacks):** None in this codebase. Better Auth tables exist in `lib/db/schema.ts`, and `lib/auth-session.ts` is currently stubbed (`getOptionalUserId()` returns `null`); no `/api/auth/[...all]` route handler is mounted yet.
- **Cron jobs / queue consumers / background jobs:** None. (Startup DB migration runs once in `instrumentation.ts:6`.)
- **Emails / payments / charges:** None directly, **but** several write paths trigger **paid metered external API calls** (Anthropic Claude Messages API, Google Places API Enterprise+Atmosphere SKU, fal.ai `nano-banana-2` image generation) and SQLite/D1 writes.

---

## Inventory of Write Paths

### 1. `generateReviewAction` → `saveReview` (Server Action + DB Insert + Paid LLM Call)
- **Files & Lines:**
  - Action: `app/review/[placeId]/actions.ts:52` (`generateReviewAction`)
  - Service: `lib/services/reviews.ts:21` (`saveReview`)
  - Caller: `app/review/[placeId]/_components/review-flow.tsx:68`
- **Writes / Triggers:**
  - Calls Google Places API `getPlaceSummary` (`lib/places.ts:154`) if business is not yet cached in `businesses`.
  - Calls Anthropic Messages API `generateReview` (`lib/ai/generate.ts:276`) — paid per call.
  - Executes `INSERT INTO reviews (...)` (`lib/services/reviews.ts:23`) with a newly generated `crypto.randomUUID()` primary key.
- **Risk under concurrent double-fire:** **CRITICAL.** No idempotency key, no unique index on `reviews`, and no in-flight deduplication. Two simultaneous identical submissions invoke Anthropic **twice** (2x paid LLM spend) and insert **two duplicate `reviews` rows** with different IDs and different generated text.

### 2. `prepareInterviewAction` → `prepareInterview` (Server Action + DB Upsert + 3 Paid API Calls)
- **Files & Lines:**
  - Action: `app/review/[placeId]/actions.ts:40` (`prepareInterviewAction`)
  - Service: `lib/services/interview.ts:34` (`prepareInterview`)
  - Caller: `app/review/[placeId]/_components/review-flow.tsx:40`
- **Writes / Triggers:**
  - On cold or expired (>60d) cache:
    - Calls Google Places API `getPlaceDetails` (`lib/places.ts:178`) with `reviews` field mask (**Enterprise+Atmosphere SKU** — highest Places billing tier).
    - Calls Anthropic Messages API `generateReviewSummary` (`lib/ai/generate.ts:75`).
    - Calls Anthropic Messages API `generateQuestionSet` (`lib/ai/generate.ts:185`).
  - Executes `INSERT INTO businesses ... ON CONFLICT(place_id) DO UPDATE SET ...` (`lib/services/interview.ts:59-88`).
- **Risk under concurrent double-fire:** **HIGH.** Classic cache-stampede check-then-act race. Both concurrent requests read an empty/stale cache, fire all 3 paid upstream API calls in parallel (**6 paid calls instead of 3**), upsert twice, and return **different** `questionSet` payloads to each caller while overwriting the first cached set.

### 3. `regenerateReviewAction` → `replaceReviewText` (Server Action + DB Update + Paid LLM Call)
- **Files & Lines:**
  - Action: `app/review/[placeId]/actions.ts:77` (`regenerateReviewAction`)
  - Service: `lib/services/reviews.ts:75` (`replaceReviewText`)
  - Caller: `app/review/[placeId]/_components/result.tsx:69`
- **Writes / Triggers:**
  - Calls Anthropic Messages API `generateReview` (`lib/ai/generate.ts:276`) — paid per call.
  - Executes `UPDATE reviews SET generated_text = ?, final_text = ?, updated_at = ? WHERE id = ?` (`lib/services/reviews.ts:79`).
- **Risk under concurrent double-fire:** **HIGH.** Both calls pass `assertOwner`, invoke Anthropic **twice** (2x paid LLM spend), and race on `UPDATE reviews`. Caller 1 and Caller 2 receive **different review texts** while the DB keeps whichever write landed last — leaving one client's displayed draft diverged from persisted state.

### 4. `generateSignAction` → `generateSign` (Server Action + Paid Image Generation Call)
- **Files & Lines:**
  - Action: `app/for-business/actions.ts:40` (`generateSignAction`)
  - Service: `lib/services/signs.ts:40` (`generateSign`)
  - External client: `lib/fal.ts:40` (`generateImage`)
  - Caller: `app/for-business/_components/business-qr-studio.tsx:181`
- **Writes / Triggers:**
  - Calls fal.ai `POST https://fal.run/fal-ai/nano-banana-2` — paid per image generation.
  - No DB write.
- **Risk under concurrent double-fire:** **HIGH.** Double-click or concurrent retry invokes fal.ai **twice** (2x paid image generation charges) and returns two different images.

### 5. `deleteReview` (Service-Layer DB Delete)
- **Files & Lines:**
  - Service: `lib/services/reviews.ts:94` (`deleteReview`)
  - Currently exported in `lib/services/reviews.ts` (not yet wired to a Server Action).
- **Writes / Triggers:**
  - Reads row, runs `assertOwner`, executes `DELETE FROM reviews WHERE id = ?` (`lib/services/reviews.ts:98`).
- **Risk under concurrent double-fire:** **MEDIUM.** Race between `getReview` and `DELETE`: if the second call reads after the first deletes, it throws `Error("Not found")` instead of returning the same result as the first delete; if both read before delete, both succeed. Behavior is timing-dependent.

### 6. `saveFinalTextAction` → `updateReviewText` (Server Action + DB Update)
- **Files & Lines:**
  - Action: `app/review/[placeId]/actions.ts:105` (`saveFinalTextAction`)
  - Service: `lib/services/reviews.ts:60` (`updateReviewText`)
  - Caller: `app/review/[placeId]/_components/result.tsx:54`
- **Writes / Triggers:**
  - Reads row, verifies `assertOwner`, executes `UPDATE reviews SET final_text = ?, updated_at = ? WHERE id = ?` (`lib/services/reviews.ts:68`).
- **Risk under concurrent double-fire:** **LOW (naturally idempotent).** Identical payloads set `final_text` to the same value; both return `{ ok: true }`. SQLite WAL + `busy_timeout = 5000` serializes concurrent writes cleanly.

### 7. `markHandoffAttemptedAction` → `markHandoffAttempted` (Server Action + DB Update)
- **Files & Lines:**
  - Action: `app/review/[placeId]/actions.ts:123` (`markHandoffAttemptedAction`)
  - Service: `lib/services/reviews.ts:84` (`markHandoffAttempted`)
  - Caller: `app/review/[placeId]/_components/result.tsx:105`
- **Writes / Triggers:**
  - Reads row, verifies `assertOwner`, executes `UPDATE reviews SET handoff_attempted = true, updated_at = ? WHERE id = ?` (`lib/services/reviews.ts:89`).
- **Risk under concurrent double-fire:** **LOW (naturally idempotent).** Boolean flag transitions `false -> true`; second call is a no-op semantically and returns `{ ok: true }`. (Can skip the redundant write when `handoffAttempted` is already `true`.)

### 8. `claimAnonymousReviews` (Service-Layer DB Update)
- **Files & Lines:**
  - Service: `lib/services/reviews.ts:130` (`claimAnonymousReviews`)
- **Writes / Triggers:**
  - Executes `UPDATE reviews SET user_id = ?, updated_at = ? WHERE session_id = ? AND user_id IS NULL` (`lib/services/reviews.ts:133`).
- **Risk under concurrent double-fire:** **LOW (naturally idempotent).** Guarded by `AND user_id IS NULL`; second concurrent call matches 0 rows and leaves claimed rows intact.

### 9. Cloudflare Search Worker `POST /autocomplete` (D1 Atomic Counter Upsert + Places API)
- **Files & Lines:**
  - Worker: `cloudflare/search/worker.ts:25` (`fetch`), `cloudflare/search/worker.ts:18` (`reserve` SQL)
  - Schema: `cloudflare/search/schema.sql:1` (`autocomplete_usage`)
- **Writes / Triggers:**
  - D1 SQLite upsert: `INSERT INTO autocomplete_usage (month, requests) VALUES (?1, 1) ON CONFLICT(month) DO UPDATE SET requests = requests + 1 WHERE requests < 5000 RETURNING requests`.
  - Upstream Google Places API `POST /v1/places:autocomplete`.
- **Risk under concurrent double-fire:** **LOW.** The monthly cap upsert is atomic (`ON CONFLICT ... WHERE requests < 5000 RETURNING requests`), so concurrent requests at `requests = 4999` cannot exceed 5,000 or crash with a unique-constraint error. Two concurrent identical requests each consume 1 quota unit (expected for stateless type-ahead search without a client request ID).

### 10. `generateQrAction` → `businessQr` (Server Action — Pure Computation)
- **Files & Lines:**
  - Action: `app/for-business/actions.ts:19` (`generateQrAction`)
  - Helper: `lib/business-qr.ts`
- **Writes / Triggers:** None (pure deterministic QR PNG/SVG generation in memory).
- **Risk under concurrent double-fire:** **NONE (pure & idempotent).**

### 11. `resolveLink` & `searchBusinessesAction` (Read/Lookup Server Actions)
- **Files & Lines:**
  - `app/actions.ts:14` (`resolveLink`) → Google Places `getPlaceSummary` / `searchPlaces` + URL redirect expansion.
  - `app/start/actions.ts:13` (`searchBusinessesAction`) → Google Places `autocompletePlaces`.
- **Writes / Triggers:** No DB writes; read-only external Places lookups.

### 12. Startup Migrations `register()` → `runMigrations()`
- **Files & Lines:**
  - `instrumentation.ts:6` (`register`)
  - `lib/db/migrate.ts:12` (`runMigrations`)
- **Writes / Triggers:** Drizzle `migrate()` creates `__drizzle_migrations` and runs pending SQL files from `drizzle/`.
- **Risk:** Idempotent via Drizzle's `__drizzle_migrations` journal.

---

## Verification Results (Before vs After)

Harness: `tests/idempotency.test.ts` (uses a start-latch barrier to fire two identical requests on the exact same tick via `Promise.all`, against in-memory SQLite with real `drizzle/` migrations and mocked upstream providers).

| Write path | Before (concurrent double-fire) | Fix | After |
| --- | --- | --- | --- |
| `generateReviewAction` (`app/review/[placeId]/actions.ts:95`) | **2 duplicate `reviews` rows**, **2 Anthropic calls**, 2 different `reviewId`s & texts | Added `reviews.idempotency_key` + `UNIQUE` index (`drizzle/0002_review_idempotency.sql`), `ON CONFLICT DO NOTHING` + re-read fallback, owner-scoped key derivation, single-flight coalescing (`lib/single-flight.ts`), and client `idempotencyKey` in `ReviewFlow` | **1 row, 1 Anthropic call**, identical `{ reviewId, text, rating }` for both callers (and 0 extra calls on sequential retry) |
| `prepareInterviewAction` (`app/review/[placeId]/actions.ts:83`) | **6 paid API calls instead of 3** (2x Places Enterprise+Atmosphere `getPlaceDetails`, 2x Anthropic summary, 2x Anthropic questions), 2 upserts, different `questionSet`s | Single-flight coalescing per `placeId` with DB freshness re-check in `lib/services/interview.ts` | **1 Places call, 1 summary, 1 question set**, 1 DB upsert, identical `questionSet` for both callers |
| `regenerateReviewAction` (`app/review/[placeId]/actions.ts:152`) | **2 Anthropic calls**, racing `UPDATE reviews`, callers received different texts (UI diverged from DB) | Added `reviews.last_regenerate_key` for replay protection + single-flight coalescing per `(reviewId, idempotencyKey \| avoid)` | **1 Anthropic call, 1 DB update**, identical text for both callers matching DB |
| `generateSignAction` (`app/for-business/actions.ts:42`) | **2 fal.ai image generation calls** (2x spend), 2 different PNGs | Single-flight coalescing in `lib/services/signs.ts` keyed by `idempotencyKey` or normalized `businessName` | **1 fal.ai call**, identical PNG for both callers (sequential "Try another design" still generates fresh concept) |
| `deleteReview` (`lib/services/reviews.ts:130`) | Second concurrent call threw `Error("Not found")` after first deleted the row | Idempotent delete when row is already absent + owner-scoped `DELETE ... WHERE` (still throws `Forbidden` for non-owners when row exists) | Both concurrent deletes succeed cleanly; non-owners still get `Forbidden` |
| `saveFinalTextAction` (`app/review/[placeId]/actions.ts:198`) | Both succeeded; consistent `finalText` | Naturally idempotent (no change needed) | Pass |
| `markHandoffAttemptedAction` (`app/review/[placeId]/actions.ts:216`) | Both succeeded; flag set to `true` | Naturally idempotent; short-circuits redundant `UPDATE` when already `true` | Pass |
| `claimAnonymousReviews` (`lib/services/reviews.ts:171`) | Both succeeded; `user_id` claimed once | Naturally idempotent (`WHERE session_id = ? AND user_id IS NULL`) | Pass |
| `generateQrAction` (`app/for-business/actions.ts:19`) | Both succeeded; identical QR payload | Pure deterministic computation | Pass |
| Cloudflare `/autocomplete` (`cloudflare/search/worker.ts:25`) | At 4999/5000 cap, atomic D1 upsert allowed 1 (`200`) and rejected 1 (`429`) | Already atomic (`ON CONFLICT ... WHERE requests < 5000 RETURNING requests`) | Pass |

## Migration Safety (`drizzle/0002_review_idempotency.sql`)

- Adds two nullable columns (`idempotency_key`, `last_regenerate_key`) and `CREATE UNIQUE INDEX reviews_idempotency_key_unique ON reviews (idempotency_key)`.
- Existing rows receive `NULL`; SQLite treats `NULL`s as distinct in a `UNIQUE` index, so existing data cannot fail the constraint (verified in `tests/idempotency.test.ts` test #13).
- No local SQLite database exists in this worktree, and no migration was applied to production.
- Reversible via `DROP INDEX IF EXISTS reviews_idempotency_key_unique; ALTER TABLE reviews DROP COLUMN idempotency_key; ALTER TABLE reviews DROP COLUMN last_regenerate_key;`.

