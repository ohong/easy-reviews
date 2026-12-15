// §2 Entry & business resolution (WS-A). Wire to the resolver service + browser.
// Recommendation: unit-test the URL parser against fixtures.urls with Places mocked
// at the service boundary; use Playwright for the confirmation-card / fallback UI.
import { describe, expect, test } from "bun:test";
import { resolveMapsInput } from "@/lib/resolve";

const candidate = (name: string) => ({
  placeId: "ChIJ_candidate",
  name,
  address: "123 Main St",
  category: "Cafe",
  primaryType: "cafe",
  lat: 37.77,
  lng: -122.41,
  rating: 4.5,
});

describe("Entry & resolution", () => {
  test.todo("AC-RES-1: short link is redirect-expanded before parsing", () => {});
  test("AC-RES-2: confident place URL → coordinate-biased top place_id", async () => {
    let lookup:
      | { query: string; bias?: { lat: number; lng: number; radius?: number } }
      | undefined;
    const r = await resolveMapsInput(
      "https://www.google.com/maps/place/Blue+Bottle+Coffee/@37.7956,-122.3934,17z",
      async (query, options) => {
        lookup = { query, bias: options?.bias };
        return [candidate("Blue Bottle Coffee")];
      },
    );
    expect(r.placeId).toBe("ChIJ_candidate");
    expect(lookup).toEqual({
      query: "Blue Bottle Coffee",
      bias: { lat: 37.7956, lng: -122.3934, radius: 2000 },
    });
  });
  test.todo("AC-RES-3: confirmation card always shown for pasted URLs before interview", () => {});
  test("AC-RES-4: low-confidence (renamed) → manual search, not auto-proceed", async () => {
    const r = await resolveMapsInput(
      "https://www.google.com/maps/place/Tartine+Bakery/@37.77,-122.41,17z",
      async () => [candidate("Tartine Manufactory")],
    );
    expect(r).toEqual({ query: "Tartine Bakery" });
  });
  test("AC-RES-5: coords-only URL → manual search/confirm step", async () => {
    const r = await resolveMapsInput(
      "https://www.google.com/maps/@37.77,-122.41,17z",
    );
    expect(r).toEqual({ manualSearch: true });
  });
  test("AC-RES-6: directions/search-list URL → friendly rejection", async () => {
    const directions = await resolveMapsInput(
      "https://www.google.com/maps/dir/Home/Work",
    );
    const search = await resolveMapsInput(
      "https://www.google.com/maps/search/coffee",
    );
    expect(directions.reason?.toLowerCase()).toContain("directions");
    expect(search.reason?.toLowerCase()).toContain("search results");
  });
  test.todo("AC-RES-7: 'Search again' returns to entry without losing session", () => {});
  test.todo("AC-RES-8: GOOGLE_MAPS_API_KEY / ANTHROPIC_API_KEY absent from client bundle & requests", () => {});
});
