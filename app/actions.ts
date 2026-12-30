"use server";

import { resolveMapsInput } from "@/lib/resolve";
import { features } from "@/lib/env";
import { getPlaceSummary } from "@/lib/places";

export type PlaceChoice = {
  placeId: string | null;
  mainText: string;
  secondaryText: string | null;
  category?: string | null;
};

export async function resolveLink(
  input: string,
  includeAddress = false,
): Promise<{ place: PlaceChoice } | { reviewPath: string } | { error: string }> {
  if (typeof input !== "string" || input.length > 4096)
    return { error: "That link is too long. Enter the business name and city instead." };
  try {
    const result = await resolveMapsInput(input);
    if (features.places && result.placeId) {
      if (!includeAddress)
        return { reviewPath: "/review/" + encodeURIComponent(result.placeId) + "?confirm=1" };
      const place = await getPlaceSummary(result.placeId);
      return {
        place: { placeId: place.placeId, mainText: place.name, secondaryText: place.address },
      };
    }
    if (result.manualSearch)
      return { error: "That link only has coordinates. Enter the business name and city." };
    if (result.query && result.query.length <= 200) {
      return { place: { placeId: null, mainText: result.query, secondaryText: null } };
    }
    return { error: result.reason || "Enter the business name and city instead." };
  } catch {
    return { error: "We couldn’t open that link. Enter the business name and city instead." };
  }
}
