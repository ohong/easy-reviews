"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MapPin, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { searchBusinessesAction } from "../actions";
import type { PlaceSuggestion } from "@/lib/places";

type SearchResponse =
  | { ok: true; suggestions: PlaceSuggestion[] }
  | { ok: false; error: string };

export type BusinessSearchState = {
  query: string;
  requestId: number;
  settled: boolean;
  results: PlaceSuggestion[];
  error: string | null;
};

export function changeSearchQuery(
  state: BusinessSearchState,
  query: string,
): BusinessSearchState {
  return {
    query,
    requestId: state.requestId + 1,
    settled: false,
    results: [],
    error: null,
  };
}

export function applySearchResponse(
  state: BusinessSearchState,
  requestId: number,
  response: SearchResponse,
): BusinessSearchState {
  if (requestId !== state.requestId) return state;
  if (response.ok) {
    return { ...state, settled: true, results: response.suggestions, error: null };
  }
  return { ...state, settled: true, results: [], error: response.error };
}

export function shouldShowEmptyState(state: BusinessSearchState) {
  return (
    state.settled &&
    state.query.trim().length >= 2 &&
    state.results.length === 0 &&
    state.error === null
  );
}

export function BusinessSearch({
  initialQuery = "",
  onPick,
}: {
  initialQuery?: string;
  /** Defaults to navigating into the review flow for the chosen place. */
  onPick?: (suggestion: PlaceSuggestion) => void;
}) {
  const router = useRouter();
  const [search, setSearch] = useState<BusinessSearchState>({
    query: initialQuery,
    requestId: 0,
    settled: false,
    results: [],
    error: null,
  });
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const q = search.query.trim();
    if (q.length < 2) return;
    const requestId = search.requestId;
    const timer = setTimeout(() => {
      startTransition(async () => {
        const res = await searchBusinessesAction(q);
        setSearch((state) => applySearchResponse(state, requestId, res));
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [search.query, search.requestId]);

  function pick(s: PlaceSuggestion) {
    if (onPick) onPick(s);
    else router.push(`/review/${encodeURIComponent(s.placeId)}`);
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Search input */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          autoFocus
          value={search.query}
          onChange={(e) =>
            setSearch((state) => changeSearchQuery(state, e.target.value))
          }
          placeholder="Search for a business by name"
          aria-label="Search for a business"
          className="h-12 pl-10 text-base"
        />
        {pending && (
          <Loader2 className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
      </div>

      {/* Error state */}
      {search.error && (
        <p className="px-1 text-sm text-destructive" role="alert">
          {search.error}
        </p>
      )}

      {/* Results list */}
      {search.results.length > 0 && (
        <ul className="overflow-hidden rounded-2xl bg-card shadow-soft ring-1 ring-border/70">
          {search.results.map((s) => (
            <li key={s.placeId} className="border-b border-border/50 last:border-b-0">
              <button
                type="button"
                onClick={() => pick(s)}
                className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-secondary"
              >
                {/* Avatar tile */}
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-sage-tint text-sage-deep">
                  <MapPin className="size-4" />
                </span>
                <span className="flex flex-col">
                  <span className="font-medium text-foreground">{s.mainText}</span>
                  {s.secondaryText && (
                    <span className="text-sm text-muted-foreground">
                      {s.secondaryText}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Empty state */}
      {!pending && shouldShowEmptyState(search) && (
        <p className="px-1 text-sm text-muted-foreground">
          No matches yet — keep typing.
        </p>
      )}
    </div>
  );
}
