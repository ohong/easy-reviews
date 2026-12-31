import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import path from "node:path";
import * as schema from "@/lib/db/schema";
import type { InterviewAnswers } from "@/lib/types";

// ── Test-only env (never touches real providers or on-disk DB) ───────────────
// Mock @/lib/env so test execution order in `bun test` cannot leave `features`
// or `require*Key()` frozen from an earlier import of lib/env.ts.
mock.module("@/lib/env", () => ({
  env: {
    NODE_ENV: "test",
    ANTHROPIC_API_KEY: "test-anthropic-key",
    ANTHROPIC_MODEL: "test-model",
    GOOGLE_API_KEY: "test-google-key",
    FAL_KEY: "test-fal-key",
    DATABASE_URL: ":memory:",
    BETTER_AUTH_URL: "http://localhost:3000",
  },
  features: {
    anthropic: true,
    places: true,
    googleAuth: false,
    imageGeneration: true,
  },
  requireAnthropicKey: () => "test-anthropic-key",
  requireGoogleKey: () => "test-google-key",
  requireFalKey: () => "test-fal-key",
}));

// ── In-memory SQLite + Drizzle (runs real drizzle/ migrations) ───────────────
const sqlite = new Database(":memory:");
sqlite.exec("PRAGMA foreign_keys = ON;");
const testDb = drizzle({ client: sqlite, schema });
migrate(testDb, { migrationsFolder: path.join(process.cwd(), "drizzle") });

mock.module("@/lib/db", () => ({
  db: testDb,
  sqlite,
  schema,
}));

// ── External call counters & controlled async mocks ──────────────────────────
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

const counts = {
  anthropicSummary: 0,
  anthropicQuestions: 0,
  anthropicReview: 0,
  placesDetails: 0,
  placesSummary: 0,
  placesAutocomplete: 0,
  falGenerate: 0,
};

function resetCounts() {
  counts.anthropicSummary = 0;
  counts.anthropicQuestions = 0;
  counts.anthropicReview = 0;
  counts.placesDetails = 0;
  counts.placesSummary = 0;
  counts.placesAutocomplete = 0;
  counts.falGenerate = 0;
}

mock.module("@/lib/anthropic", () => ({
  MODEL: "test-model",
  anthropic: () => ({
    messages: {
      create: async (params: { tool_choice?: { name?: string } }) => {
        const toolName = params.tool_choice?.name;
        await delay(25);

        if (toolName === "emit_summary") {
          const n = ++counts.anthropicSummary;
          return {
            content: [
              {
                type: "tool_use",
                id: `sum-${n}`,
                name: "emit_summary",
                input: {
                  note: {
                    summary: `Summary #${n}: guests mention espresso and staff.`,
                    themes: ["espresso", "service", "seating"],
                  },
                },
              },
            ],
          };
        }

        if (toolName === "emit_questions") {
          const n = ++counts.anthropicQuestions;
          return {
            content: [
              {
                type: "tool_use",
                id: `q-${n}`,
                name: "emit_questions",
                input: {
                  questions: [
                    {
                      id: `q_order_${n}`,
                      prompt: "What did you get?",
                      type: "single",
                      options: [
                        { id: "latte", label: "Latte" },
                        { id: "pastry", label: "Pastry" },
                      ],
                    },
                    {
                      id: "q_stood_out",
                      prompt: "What stood out?",
                      type: "multi",
                      options: [
                        { id: "coffee", label: "Coffee" },
                        { id: "service", label: "Service" },
                        { id: "vibe", label: "Vibe" },
                        { id: "speed", label: "Speed" },
                      ],
                    },
                    {
                      id: "q_more",
                      prompt: "Anything else to share?",
                      type: "text",
                      optional: true,
                    },
                  ],
                },
              },
            ],
          };
        }

        if (toolName === "emit_review") {
          const n = ++counts.anthropicReview;
          return {
            content: [
              {
                type: "tool_use",
                id: `rev-${n}`,
                name: "emit_review",
                input: {
                  review: `Draft number ${n}: Stopped by Cedar Coffee for a morning latte and a quick break. The coffee was balanced, the staff kept the line moving, and the seating felt calm enough to catch my breath before work. Everything matched what I hoped for on a weekday stop, and I would gladly swing by again next time I am in the neighborhood.`,
                },
              },
            ],
          };
        }

        throw new Error(`Unexpected tool_choice: ${toolName}`);
      },
    },
  }),
}));

// Import actions & services AFTER mocks are registered.
const {
  prepareInterviewAction,
  generateReviewAction,
  regenerateReviewAction,
  saveFinalTextAction,
  markHandoffAttemptedAction,
} = await import("@/app/review/[placeId]/actions");
const { generateSignAction, generateQrAction } = await import(
  "@/app/for-business/actions"
);
const { deleteReview, claimAnonymousReviews, getReview } = await import(
  "@/lib/services/reviews"
);
const workerModule = await import("@/cloudflare/search/worker");

// ── Start-latch barrier: releases all N callers at the exact same tick ───────
function fireConcurrently<T>(...fns: Array<() => Promise<T>>): Promise<T[]> {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let ready = 0;
  const allReady = new Promise<void>((resolve) => {
    const check = () => {
      ready += 1;
      if (ready === fns.length) resolve();
    };
    for (const fn of fns) {
      void fn; // referenced below
    }
    void check;
  });
  void allReady;

  let arrived = 0;
  const promises = fns.map(async (fn) => {
    arrived += 1;
    if (arrived === fns.length) {
      queueMicrotask(release);
    }
    await gate;
    return fn();
  });

  return Promise.all(promises);
}

const realFetch = globalThis.fetch;

function installFetchMock() {
  globalThis.fetch = mock(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();

    if (url.startsWith("https://places.googleapis.com/v1/places:autocomplete")) {
      counts.placesAutocomplete += 1;
      await delay(15);
      return Response.json({
        suggestions: [
          {
            placePrediction: {
              placeId: "ChIJ_cedar_1",
              structuredFormat: {
                mainText: { text: "Cedar Coffee" },
                secondaryText: { text: "123 Oak St, Austin, TX" },
              },
              types: ["cafe"],
            },
          },
        ],
      });
    }

    if (url.startsWith("https://places.googleapis.com/v1/places/")) {
      const headers = new Headers(init?.headers);
      const mask = headers.get("X-Goog-FieldMask") ?? "";
      await delay(20);
      if (mask.includes("reviews")) {
        counts.placesDetails += 1;
        return Response.json({
          id: "ChIJ_cedar_1",
          displayName: { text: "Cedar Coffee" },
          formattedAddress: "123 Oak St, Austin, TX",
          primaryType: "cafe",
          primaryTypeDisplayName: { text: "Cafe" },
          location: { latitude: 30.26, longitude: -97.74 },
          rating: 4.7,
          reviews: [
            {
              rating: 5,
              text: { text: "Great espresso and quick counter service." },
              relativePublishTimeDescription: "a week ago",
              authorAttribution: { displayName: "Alex" },
            },
          ],
        });
      }
      counts.placesSummary += 1;
      return Response.json({
        id: "ChIJ_cedar_1",
        displayName: { text: "Cedar Coffee" },
        formattedAddress: "123 Oak St, Austin, TX",
        primaryType: "cafe",
        primaryTypeDisplayName: { text: "Cafe" },
        location: { latitude: 30.26, longitude: -97.74 },
        rating: 4.7,
      });
    }

    if (url.startsWith("https://fal.run/fal-ai/nano-banana-2")) {
      const n = ++counts.falGenerate;
      await delay(25);
      return Response.json({
        images: [
          {
            url: `data:image/png;base64,${Buffer.from(`fake-sign-${n}`).toString("base64")}`,
          },
        ],
      });
    }

    throw new Error(`Unexpected outbound fetch in idempotency test: ${url}`);
  }) as unknown as typeof fetch;
}

const SAMPLE_ANSWERS: InterviewAnswers = [
  { questionId: "q_rating", prompt: "Overall?", type: "rating", value: 5 },
  {
    questionId: "q_order",
    prompt: "What did you get?",
    type: "single",
    value: "latte",
    labels: ["Latte"],
  },
  {
    questionId: "q_stood_out",
    prompt: "What stood out?",
    type: "multi",
    value: ["coffee", "service"],
    labels: ["Coffee", "Service"],
  },
];

function seedBusiness(placeId = "ChIJ_cedar_1") {
  sqlite
    .prepare(
      "INSERT OR REPLACE INTO businesses (place_id, name, category) VALUES (?, ?, ?)",
    )
    .run(placeId, "Cedar Coffee", "Cafe");
}

function seedUser(id = "user_1", email = "user1@example.com") {
  const now = Math.floor(Date.now() / 1000);
  sqlite
    .prepare(
      "INSERT OR REPLACE INTO user (id, name, email, email_verified, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)",
    )
    .run(id, "Test User", email, now, now);
}

beforeEach(() => {
  sqlite.exec("DELETE FROM reviews; DELETE FROM businesses; DELETE FROM user;");
  resetCounts();
  installFetchMock();
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("Concurrent double-fire idempotency harness", () => {
  test("1. generateReviewAction — double-fire produces 1 review row, 1 Anthropic call, identical responses", async () => {
    seedBusiness("ChIJ_cedar_1");
    const payload = {
      placeId: "ChIJ_cedar_1",
      rating: 5,
      answers: SAMPLE_ANSWERS,
      sessionId: "sess_double_submit",
    };

    const [r1, r2] = await fireConcurrently(
      () => generateReviewAction(payload),
      () => generateReviewAction(payload),
    );

    const rowCount = sqlite
      .query<{ n: number }, []>("SELECT COUNT(*) as n FROM reviews")
      .get()!.n;

    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(rowCount).toBe(1);
    expect(counts.anthropicReview).toBe(1);
    if (r1.ok && r2.ok) {
      expect(r1.reviewId).toBe(r2.reviewId);
      expect(r1.text).toBe(r2.text);
    }
  });

  test("2. prepareInterviewAction — concurrent cold-cache hits call Places & Anthropic once and return identical questionSet", async () => {
    const [r1, r2] = await fireConcurrently(
      () => prepareInterviewAction("ChIJ_cedar_1"),
      () => prepareInterviewAction("ChIJ_cedar_1"),
    );

    const bizCount = sqlite
      .query<{ n: number }, []>("SELECT COUNT(*) as n FROM businesses")
      .get()!.n;

    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(bizCount).toBe(1);
    expect(counts.placesDetails).toBe(1);
    expect(counts.anthropicSummary).toBe(1);
    expect(counts.anthropicQuestions).toBe(1);
    if (r1.ok && r2.ok) {
      expect(r1.questionSet).toEqual(r2.questionSet);
    }
  });

  test("3. regenerateReviewAction — double-fire calls Anthropic once and returns identical text matching DB", async () => {
    seedBusiness("ChIJ_cedar_1");
    const initial = await generateReviewAction({
      placeId: "ChIJ_cedar_1",
      rating: 5,
      answers: SAMPLE_ANSWERS,
      sessionId: "sess_regen",
    });
    expect(initial.ok).toBe(true);
    if (!initial.ok) return;
    counts.anthropicReview = 0;

    const input = {
      reviewId: initial.reviewId,
      sessionId: "sess_regen",
      revision: 1,
      avoid: initial.text,
    };

    const [r1, r2] = await fireConcurrently(
      () => regenerateReviewAction(input),
      () => regenerateReviewAction(input),
    );

    const stored = await getReview(initial.reviewId);
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(counts.anthropicReview).toBe(1);
    if (r1.ok && r2.ok) {
      expect(r1.text).toBe(r2.text);
      expect(stored?.finalText).toBe(r1.text);
      expect(stored?.generatedText).toBe(r1.text);
    }
  });

  test("4. generateSignAction — double-fire calls fal.ai once and returns identical PNG", async () => {
    const [r1, r2] = await fireConcurrently(
      () => generateSignAction("Cedar Coffee"),
      () => generateSignAction("Cedar Coffee"),
    );

    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(counts.falGenerate).toBe(1);
    if (r1.ok && r2.ok) {
      expect(r1.png).toBe(r2.png);
    }
  });

  test("5. deleteReview — concurrent double-delete succeeds cleanly for both callers", async () => {
    seedBusiness("ChIJ_cedar_1");
    const created = await generateReviewAction({
      placeId: "ChIJ_cedar_1",
      rating: 5,
      answers: SAMPLE_ANSWERS,
      sessionId: "sess_del",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const results = await Promise.allSettled(
      await (async () => {
        const [p1, p2] = await fireConcurrently(
          async () => {
            await deleteReview(created.reviewId, { sessionId: "sess_del" });
            return "deleted";
          },
          async () => {
            await delay(1);
            await deleteReview(created.reviewId, { sessionId: "sess_del" });
            return "deleted";
          },
        );
        return [Promise.resolve(p1), Promise.resolve(p2)];
      })(),
    );

    expect(results.every((r) => r.status === "fulfilled")).toBe(true);
    expect(await getReview(created.reviewId)).toBeNull();
  });

  test("6. saveFinalTextAction — concurrent identical edits succeed with consistent finalText", async () => {
    seedBusiness("ChIJ_cedar_1");
    const created = await generateReviewAction({
      placeId: "ChIJ_cedar_1",
      rating: 5,
      answers: SAMPLE_ANSWERS,
      sessionId: "sess_edit",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const edited = "Updated review text in my own words.";
    const [r1, r2] = await fireConcurrently(
      () =>
        saveFinalTextAction({
          reviewId: created.reviewId,
          revision: 1,
          finalText: edited,
          sessionId: "sess_edit",
        }),
      () =>
        saveFinalTextAction({
          reviewId: created.reviewId,
          revision: 1,
          finalText: edited,
          sessionId: "sess_edit",
        }),
    );

    expect(r1).toEqual({ ok: true });
    expect(r2).toEqual({ ok: true });
    const stored = await getReview(created.reviewId);
    expect(stored?.finalText).toBe(edited);
  });

  test("7. markHandoffAttemptedAction — concurrent double-tap succeeds and sets flag once", async () => {
    seedBusiness("ChIJ_cedar_1");
    const created = await generateReviewAction({
      placeId: "ChIJ_cedar_1",
      rating: 5,
      answers: SAMPLE_ANSWERS,
      sessionId: "sess_handoff",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const [r1, r2] = await fireConcurrently(
      () =>
        markHandoffAttemptedAction({
          reviewId: created.reviewId,
          sessionId: "sess_handoff",
        }),
      () =>
        markHandoffAttemptedAction({
          reviewId: created.reviewId,
          sessionId: "sess_handoff",
        }),
    );

    expect(r1).toEqual({ ok: true });
    expect(r2).toEqual({ ok: true });
    const stored = await getReview(created.reviewId);
    expect(stored?.handoffAttempted).toBe(true);
  });

  test("8. claimAnonymousReviews — concurrent claim assigns userId cleanly once", async () => {
    seedBusiness("ChIJ_cedar_1");
    seedUser("user_1");
    const created = await generateReviewAction({
      placeId: "ChIJ_cedar_1",
      rating: 5,
      answers: SAMPLE_ANSWERS,
      sessionId: "sess_claim",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    await fireConcurrently(
      () => claimAnonymousReviews("sess_claim", "user_1"),
      () => claimAnonymousReviews("sess_claim", "user_1"),
    );

    const stored = await getReview(created.reviewId);
    expect(stored?.userId).toBe("user_1");
  });

  test("9. generateQrAction — concurrent double-fire returns identical QR payload", async () => {
    const [r1, r2] = await fireConcurrently(
      () => generateQrAction({ placeId: "ChIJ_cedar_1", name: "Cedar Coffee" }),
      () => generateQrAction({ placeId: "ChIJ_cedar_1", name: "Cedar Coffee" }),
    );

    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(r1).toEqual(r2);
  });

  test("10. Cloudflare autocomplete worker — concurrent requests at 4999/5000 cap allow exactly one through", async () => {
    const usageDb = new Database(":memory:");
    try {
      usageDb.exec(
        await Bun.file(
          new URL("../cloudflare/search/schema.sql", import.meta.url),
        ).text(),
      );
      const month = new Date().toISOString().slice(0, 7);
      usageDb
        .prepare("INSERT INTO autocomplete_usage (month, requests) VALUES (?, 4999)")
        .run(month);

      const env = {
        PLACES_KEY: "test-google-key",
        SEARCH_RATE: { limit: async () => ({ success: true }) },
        USAGE: {
          prepare: (sql: string) => ({
            bind: (m: string) => ({
              first: async () => usageDb.query(sql).get(m) ?? null,
            }),
          }),
        },
      };

      const makeReq = () =>
        new Request("https://easy-reviews-places.ohong.workers.dev/autocomplete", {
          method: "POST",
          headers: {
            Origin: "https://easy-reviews.ohong.workers.dev",
            "Content-Type": "text/plain",
            "Content-Length": "12",
            "CF-Connecting-IP": "203.0.113.10",
          },
          body: "Cedar Coffee",
        });

      const [res1, res2] = await fireConcurrently(
        () => workerModule.default.fetch(makeReq(), env),
        () => workerModule.default.fetch(makeReq(), env),
      );

      const statuses = [res1.status, res2.status].sort();
      expect(statuses).toEqual([200, 429]);
      expect(counts.placesAutocomplete).toBe(1);
      const row = usageDb
        .query<{ requests: number }, [string]>(
          "SELECT requests FROM autocomplete_usage WHERE month = ?",
        )
        .get(month);
      expect(row?.requests).toBe(5000);
    } finally {
      usageDb.close();
    }
  });

  test("11. Sequential retry with same idempotencyKey returns cached review & regenerate without re-calling Anthropic", async () => {
    seedBusiness("ChIJ_cedar_1");
    const first = await generateReviewAction({
      placeId: "ChIJ_cedar_1",
      rating: 5,
      answers: SAMPLE_ANSWERS,
      sessionId: "sess_retry",
      idempotencyKey: "req-create-1",
    });
    const retry = await generateReviewAction({
      placeId: "ChIJ_cedar_1",
      rating: 5,
      answers: SAMPLE_ANSWERS,
      sessionId: "sess_retry",
      idempotencyKey: "req-create-1",
    });
    expect(first).toEqual(retry);
    expect(counts.anthropicReview).toBe(1);
    if (!first.ok) return;

    const regen1 = await regenerateReviewAction({
      reviewId: first.reviewId,
      sessionId: "sess_retry",
      revision: 1,
      avoid: first.text,
      idempotencyKey: "req-regen-1",
    });
    const regenRetry = await regenerateReviewAction({
      reviewId: first.reviewId,
      sessionId: "sess_retry",
      revision: 1,
      avoid: first.text,
      idempotencyKey: "req-regen-1",
    });
    expect(regen1).toEqual(regenRetry);
    expect(counts.anthropicReview).toBe(2);
  });

  test("12. deleteReview still rejects non-owners with Forbidden", async () => {
    seedBusiness("ChIJ_cedar_1");
    const created = await generateReviewAction({
      placeId: "ChIJ_cedar_1",
      rating: 5,
      answers: SAMPLE_ANSWERS,
      sessionId: "sess_owner",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    await expect(
      deleteReview(created.reviewId, { sessionId: "sess_other" }),
    ).rejects.toThrow("Forbidden");
    expect(await getReview(created.reviewId)).not.toBeNull();
  });

  test("13. Migration 0002 applies safely over existing reviews with NULL idempotency keys", async () => {
    const legacyDb = new Database(":memory:");
    try {
      const sql = (file: string) =>
        Bun.file(new URL(`../drizzle/${file}`, import.meta.url)).text();
      legacyDb.exec(await sql("0000_even_smasher.sql"));
      legacyDb.exec(await sql("0001_review_handoff.sql"));
      legacyDb
        .prepare("INSERT INTO businesses (place_id, name) VALUES ('p1', 'Cedar')")
        .run();
      legacyDb
        .prepare(
          "INSERT INTO reviews (id, place_id, rating, answers, generated_text, final_text) VALUES (?, 'p1', 5, '[]', 't', 't')",
        )
        .run("r1");
      legacyDb
        .prepare(
          "INSERT INTO reviews (id, place_id, rating, answers, generated_text, final_text) VALUES (?, 'p1', 4, '[]', 't2', 't2')",
        )
        .run("r2");

      legacyDb.exec(await sql("0002_review_idempotency.sql"));

      const rows = legacyDb
        .query<{ id: string; idempotency_key: string | null }, []>(
          "SELECT id, idempotency_key FROM reviews ORDER BY id",
        )
        .all();
      expect(rows).toEqual([
        { id: "r1", idempotency_key: null },
        { id: "r2", idempotency_key: null },
      ]);
    } finally {
      legacyDb.close();
    }
  });
});
