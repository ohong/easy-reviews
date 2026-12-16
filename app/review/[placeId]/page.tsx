import { notFound } from "next/navigation";
import Link from "next/link";
import { getPlaceSummary, PlacesError } from "@/lib/places";
import { features } from "@/lib/env";
import { ReviewFlow } from "./_components/review-flow";
import type { PlaceChoice } from "@/app/actions";

export default async function ReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ placeId: string }>;
  searchParams: Promise<{ confirm?: string; name?: string }>;
}) {
  const { placeId } = await params;
  const { confirm, name } = await searchParams;
  let place: PlaceChoice;
  if (placeId === "example") {
    place = { placeId: null, mainText: "Maple & Moss Café", secondaryText: "Example visit" };
  } else if (placeId === "manual") {
    if (typeof name !== "string" || !name.trim() || name.length > 200) notFound();
    place = { placeId: null, mainText: name.trim(), secondaryText: null };
  } else {
    try {
      const summary = await getPlaceSummary(placeId);
      place = {
        placeId: summary.placeId,
        mainText: summary.name,
        secondaryText: summary.address,
        category: summary.category,
      };
    } catch (error) {
      if (error instanceof PlacesError && error.status === 404) notFound();
      return (
        <main className="review-shell">
          <h1 className="question">We couldn’t load this place.</h1>
          <Link className="primary-action mt-8" href="/">
            Enter the business name
          </Link>
        </main>
      );
    }
  }
  return (
    <main className="review-shell">
      <ReviewFlow
        key={placeId + place.mainText}
        place={place}
        example={placeId === "example"}
        tailored={Boolean(place.placeId && features.anthropic)}
        needsConfirm={confirm === "1"}
      />
    </main>
  );
}
