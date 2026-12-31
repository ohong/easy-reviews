import { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { Landing } from "@/app/_components/landing";
import { SiteHeader } from "@/components/site-header";
import { ReviewFlow } from "@/app/review/[placeId]/_components/review-flow";

const BusinessQrStudio = lazy(async () => ({
  default: (await import("@/app/for-business/_components/business-qr-studio")).BusinessQrStudio,
}));

function App() {
  const path = location.pathname.replace(/\/$/, "");
  const selection = new URLSearchParams(location.hash.slice(1));
  const params = new URLSearchParams(location.search);
  if (!path || path === "/start") {
    return <Landing lookupEnabled initialQuery={params.get("q") ?? ""} />;
  }
  if (path === "/for-business") {
    return (
      <main className="review-shell">
        <Suspense fallback={<p role="status">Loading QR studio…</p>}>
          <BusinessQrStudio lookupEnabled />
        </Suspense>
      </main>
    );
  }
  const example = path === "/review/example";
  const id = params.get("placeId") ?? path.match(/^\/review\/([\w-]{10,300})$/)?.[1];
  const placeId = id && /^[\w-]{10,300}$/.test(id) ? id : null;
  const name = example
    ? "Maple & Moss Café"
    : (selection.get("name") ?? params.get("name"))?.trim();
  if (path.startsWith("/review") && (placeId || (name && name.length <= 200))) {
    return (
      <main className="review-shell">
        <ReviewFlow
          place={{
            placeId,
            mainText: name || "This business",
            secondaryText: example ? "Example visit" : selection.get("address"),
            category: selection.get("category"),
          }}
          example={example}
          tailored={false}
          needsConfirm={params.get("confirm") === "1"}
        />
      </main>
    );
  }
  return <Landing lookupEnabled />;
}

createRoot(document.getElementById("app")!).render(
  <>
    <SiteHeader />
    <App />
  </>,
);
