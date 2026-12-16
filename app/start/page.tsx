import { Street } from "@/app/_components/street";
import { BusinessSearch } from "./_components/business-search";
import { features } from "@/lib/env";

export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  return (
    <main className="landing">
      <div className="hero">
        <h1>
          Find a <em>place</em>
        </h1>
        <p>Enter the name and city or paste a Google Maps link.</p>
        <BusinessSearch
          lookupEnabled={features.places}
          initialQuery={typeof q === "string" ? q : ""}
        />
      </div>
      <Street />
    </main>
  );
}
