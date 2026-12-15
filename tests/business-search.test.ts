import { describe, expect, test } from "bun:test";
import {
  applySearchResponse,
  changeSearchQuery,
  shouldShowEmptyState,
  type BusinessSearchState,
} from "@/app/start/_components/business-search";

const oldResult = {
  placeId: "old",
  mainText: "Old result",
  secondaryText: "Previous query",
  fullText: "Old result, Previous query",
};
const newResult = {
  placeId: "new",
  mainText: "New result",
  secondaryText: "Current query",
  fullText: "New result, Current query",
};

function state(overrides: Partial<BusinessSearchState> = {}): BusinessSearchState {
  return {
    query: "old",
    requestId: 3,
    settled: true,
    results: [oldResult],
    error: "old error",
    ...overrides,
  };
}

describe("business search request ordering", () => {
  test("a query change immediately clears stale results and errors", () => {
    expect(changeSearchQuery(state(), "new")).toEqual({
      query: "new",
      requestId: 4,
      settled: false,
      results: [],
      error: null,
    });
  });

  test("only an empty response for the current query shows the empty state", () => {
    const pending = changeSearchQuery(state(), "new");
    const empty = { ok: true as const, suggestions: [] };
    expect(shouldShowEmptyState(pending)).toBe(false);

    const stale = applySearchResponse(pending, 3, empty);
    expect(shouldShowEmptyState(stale)).toBe(false);

    const current = applySearchResponse(stale, 4, empty);
    expect(shouldShowEmptyState(current)).toBe(true);
  });

  test("short input also clears results without waiting for an effect", () => {
    expect(changeSearchQuery(state(), "x").results).toEqual([]);
  });

  test("an older response cannot overwrite the current results", () => {
    const current = state({ requestId: 4, results: [newResult], error: null });
    expect(
      applySearchResponse(current, 3, {
        ok: true,
        suggestions: [oldResult],
      }),
    ).toBe(current);
  });

  test("a stale error cannot replace a newer success", () => {
    const current = state({ requestId: 4, results: [newResult], error: null });
    expect(
      applySearchResponse(current, 3, { ok: false, error: "stale failure" }),
    ).toBe(current);
  });
});
