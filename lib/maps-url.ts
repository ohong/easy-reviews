export interface ParsedMapsUrl {
  placeId?: string;
  name?: string;
  lat?: number;
  lng?: number;
  kind: "place" | "directions" | "search" | "unknown";
}

function decodeName(raw: string): string {
  try {
    return decodeURIComponent(raw.replace(/\+/g, " ")).trim();
  } catch {
    return raw.replace(/\+/g, " ").trim();
  }
}

/** Pull a place_id / name / coords out of an (already-expanded) Maps URL. */
export function parseMapsUrl(input: string): ParsedMapsUrl {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    // Not a URL — treat the whole thing as a search query.
    return { name: input.trim(), kind: "search" };
  }

  const href = url.href;
  const path = url.pathname;
  if (
    !/^https?:$/.test(url.protocol) ||
    !/^(?:(?:www|maps)\.)?google\.(?:com|[a-z]{2}|(?:com|co)\.[a-z]{2})$/i.test(url.hostname)
  ) {
    return { kind: "unknown" };
  }

  // Direct place_id in a query param (most reliable).
  const idParam =
    url.searchParams.get("query_place_id") ??
    url.searchParams.get("place_id") ??
    url.searchParams.get("placeid");
  if (idParam) {
    return { placeId: idParam, name: url.searchParams.get("query")?.trim(), kind: "place" };
  }

  // Coordinates: @lat,lng (or !3dlat!4dlng).
  let lat: number | undefined;
  let lng: number | undefined;
  const at = href.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (at) {
    lat = Number(at[1]);
    lng = Number(at[2]);
  } else {
    const d3 = href.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    if (d3) {
      lat = Number(d3[1]);
      lng = Number(d3[2]);
    }
  }

  if (path.includes("/maps/dir")) {
    return { lat, lng, kind: "directions" };
  }

  // /maps/place/<name>/...
  const placeMatch = path.match(/\/maps\/place\/([^/@]+)/);
  if (placeMatch) {
    return { name: decodeName(placeMatch[1]), lat, lng, kind: "place" };
  }

  // /maps/search/<name> or ?q=<name>
  const searchMatch = path.match(/\/maps\/search\/([^/@]+)/);
  const q = url.searchParams.get("q") ?? url.searchParams.get("query");
  if (searchMatch) return { name: decodeName(searchMatch[1]), lat, lng, kind: "search" };
  if (q) return { name: decodeName(q), lat, lng, kind: "search" };

  return { lat, lng, kind: lat != null ? "place" : "unknown" };
}
