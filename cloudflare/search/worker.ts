import { suggestionsFrom, type Predictions } from "../../lib/autocomplete";
import { publicOrigin as origin } from "../../lib/public-origin";

const headers = {
  "Access-Control-Allow-Origin": origin,
  "Cache-Control": "no-store",
};

type Env = {
  PLACES_KEY: string;
  SEARCH_RATE: { limit(opts: { key: string }): Promise<{ success: boolean }> };
  USAGE: {
    prepare(sql: string): { bind(month: string): { first(): Promise<unknown> } };
  };
};

// Reserve each request atomically before contacting Google, even if the upstream call fails.
export const reserve = `INSERT INTO autocomplete_usage (month, requests) VALUES (?1, 1)
  ON CONFLICT(month) DO UPDATE SET requests = requests + 1
  WHERE requests < 5000 RETURNING requests`;

function error(status: number) {
  return Response.json({ ok: false, error: "Search unavailable." }, { status, headers });
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (new URL(request.url).pathname !== "/autocomplete") return error(404);
    if (request.headers.get("Origin") !== origin) return error(403);
    if (request.method !== "POST") return error(405);
    if (!request.headers.get("Content-Type")?.startsWith("text/plain")) return error(415);
    if (Number(request.headers.get("Content-Length") ?? Infinity) > 1024) return error(413);
    const input = (await request.text()).trim();
    if (input.length < 3 || input.length > 200) return error(400);
    try {
      const rate = await env.SEARCH_RATE.limit({
        key: request.headers.get("CF-Connecting-IP") ?? "unknown",
      });
      if (!rate.success) return error(429);
      const month = new Date().toISOString().slice(0, 7);
      if (!(await env.USAGE.prepare(reserve).bind(month).first())) return error(429);

      // A city-level hint avoids biasing search to the Worker’s outbound IP.
      const cf = (request as Request & { cf?: { latitude?: string; longitude?: string } }).cf;
      const latitude = Math.round(Number(cf?.latitude) * 10) / 10;
      const longitude = Math.round(Number(cf?.longitude) * 10) / 10;
      const locationBias =
        Number.isFinite(latitude) && Number.isFinite(longitude)
          ? { circle: { center: { latitude, longitude }, radius: 35000 } }
          : undefined;
      const response = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": env.PLACES_KEY,
          "X-Goog-FieldMask":
            "suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat,suggestions.placePrediction.types,suggestions.placePrediction.text",
        },
        body: JSON.stringify({
          input,
          locationBias,
          languageCode: "en",
          includePureServiceAreaBusinesses: true,
        }),
        signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) {
        console.error("Places autocomplete status", response.status);
        return error(502);
      }
      const data: Predictions = await response.json();
      return Response.json({ ok: true, suggestions: suggestionsFrom(data) }, { headers });
    } catch {
      return error(503);
    }
  },
};

export default worker;
