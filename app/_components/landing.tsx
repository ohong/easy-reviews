import { Street } from "@/app/_components/street";
import Link from "next/link";
import { BusinessSearch } from "../start/_components/business-search";
import { Icon } from "@/components/ui/icon";

export function Landing({
  lookupEnabled,
  initialQuery,
}: {
  lookupEnabled: boolean;
  initialQuery?: string;
}) {
  return (
    <main className="landing">
      <div className="hero">
        <h1>
          Where did you <em>go?</em>
        </h1>
        <p>Turn a few quick answers into a Google review in your own words.</p>
        <BusinessSearch lookupEnabled={lookupEnabled} initialQuery={initialQuery} />
        <Link className="example-link" href="/review/example">
          Try an example <Icon name="arrow" className="size-4" />
        </Link>
      </div>
      <Street />
    </main>
  );
}
