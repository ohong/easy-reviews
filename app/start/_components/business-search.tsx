"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { resolveLink, type PlaceChoice } from "@/app/actions";
import { searchBusinessesAction, type SearchState } from "../actions";

import type { PlaceSuggestion } from "@/lib/autocomplete";
export type BusinessSearchState = {
  query: string;
  requestId: number;
  settled: boolean;
  results: PlaceSuggestion[];
  error: string | null;
};

export function changeSearchQuery(state: BusinessSearchState, query: string): BusinessSearchState {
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
  response: SearchState,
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
    state.query.trim().length >= 3 &&
    state.results.length === 0 &&
    state.error === null
  );
}

export function BusinessSearch({
  initialQuery = "",
  onPick,
  lookupEnabled,
}: {
  initialQuery?: string;
  onPick?: (place: PlaceChoice) => void;
  lookupEnabled: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState<BusinessSearchState>({
    query: initialQuery,
    requestId: 0,
    settled: false,
    results: [],
    error: null,
  });
  const { query, results, settled, requestId } = search;
  const [open, setOpen] = useState(Boolean(initialQuery));
  const [active, setActive] = useState(-1);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const name = query.trim();
  const link =
    /^(https?:\/\/|www\.|maps\.app\.goo\.gl\/|maps\.google\.)/i.test(name) ||
    /^ChIJ[\w-]{16,}$/.test(name);
  const lookup = lookupEnabled && !link && name.length >= 3 && name.length <= 200;
  const showing = open && lookup && !error && !pending;

  useEffect(() => {
    if (!showing || settled) return;
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const next = await searchBusinessesAction(name);
        if (!stale) setSearch((state) => applySearchResponse(state, requestId, next));
      } catch {
        if (!stale)
          setSearch((state) =>
            applySearchResponse(state, requestId, { ok: false, error: "Search is unavailable." }),
          );
      }
    }, 350);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [showing, name, settled, requestId]);

  useEffect(() => {
    if (showing && active >= 0) {
      document.getElementById("place-" + active)?.scrollIntoView({ block: "nearest" });
    }
  }, [active, showing]);

  function choose(place: PlaceChoice) {
    setOpen(false);
    if (onPick) return onPick(place);
    const selection = new URLSearchParams({ name: place.mainText });
    if (place.secondaryText) selection.set("address", place.secondaryText);
    if (place.category) selection.set("category", place.category);
    const path = place.placeId
      ? encodeURIComponent(place.placeId) + "#" + selection
      : "manual?name=" + encodeURIComponent(place.mainText);
    startTransition(() => router.push("/review/" + path));
  }

  function submit() {
    if (pending) return;
    if (!name || (!link && name.length > 200)) {
      setError(
        !name
          ? "Enter a business name or Google Maps link."
          : "Business name must be 200 characters or fewer.",
      );
      input.current?.focus();
      return;
    }
    if (!link) {
      if (lookup && (!settled || results.length)) {
        setOpen(true);
        if (open && active >= 0) choose(results[active]);
        else if (results.length === 1) choose(results[0]);
        else {
          input.current?.focus();
          if (results.length > 1) setActive(0);
        }
        return;
      }
      choose({ placeId: null, mainText: name, secondaryText: null });
      return;
    }
    setError("");
    startTransition(async () => {
      try {
        const response = await resolveLink(
          /^(www\.|maps\.)/i.test(name) ? "https://" + name : name,
          Boolean(onPick),
        );
        if ("error" in response) setError(response.error);
        else if ("reviewPath" in response) router.push(response.reviewPath);
        else if (onPick) onPick(response.place);
        else
          router.push(
            "/review/manual?confirm=1&name=" +
              encodeURIComponent(response.place.mainText) +
              (response.place.placeId
                ? "&placeId=" + encodeURIComponent(response.place.placeId)
                : ""),
          );
      } catch {
        setError("That link didn’t open. Try entering the name instead.");
      }
    });
  }

  function change(value: string) {
    setSearch((state) => changeSearchQuery(state, value));
    setOpen(true);
    setActive(-1);
    setError("");
  }

  return (
    <div
      className="finder"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setOpen(false);
          setActive(-1);
        }
      }}
    >
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Icon name="search" className="size-6 shrink-0 text-primary" />
        <input
          ref={input}
          role="combobox"
          aria-label="Business name or Google Maps link"
          placeholder="Business name or Google Maps link"
          value={query}
          readOnly={pending}
          aria-expanded={showing && results.length > 0}
          aria-autocomplete="list"
          aria-controls={showing && results.length ? "places" : undefined}
          aria-activedescendant={showing && active >= 0 ? "place-" + active : undefined}
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          autoCorrect="off"
          maxLength={4096}
          onChange={(e) => change(e.target.value)}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
              setActive(-1);
            }
            if (results.length && ["ArrowDown", "ArrowUp"].includes(e.key)) {
              e.preventDefault();
              setOpen(true);
              setActive(
                e.key === "ArrowDown"
                  ? (active + 1) % results.length
                  : active <= 0
                    ? results.length - 1
                    : active - 1,
              );
            }
          }}
        />
        {query && !pending && (
          <button
            type="button"
            aria-label="Clear search"
            className="grid size-11 place-items-center"
            onClick={() => {
              change("");
              input.current?.focus();
            }}
          >
            <Icon name="close" />
          </button>
        )}
        <button className="go" aria-label={pending ? "Opening…" : "Continue"} disabled={pending}>
          {pending ? <span className="spinner" /> : <Icon name="arrow" className="size-6" />}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {showing && (
        <div className="matches" onMouseDown={(e) => e.preventDefault()}>
          {results.length ? (
            <>
              <ul id="places" role="listbox" aria-label="Businesses">
                {results.map((s, i) => (
                  <li
                    key={s.placeId}
                    id={"place-" + i}
                    role="option"
                    aria-selected={active === i}
                    onClick={() => choose(s)}
                  >
                    <Icon name="pin" className="size-5 shrink-0" />
                    <span>
                      {s.mainText}
                      <small>{s.secondaryText}</small>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="matches-footer">
                <button
                  type="button"
                  onClick={() => choose({ placeId: null, mainText: name, secondaryText: null })}
                >
                  Use typed name
                </button>
                <span translate="no">Google Maps</span>
              </div>
            </>
          ) : !settled ? (
            <p role="status" className="p-4">
              Searching Google Maps…
            </p>
          ) : (
            <button
              type="button"
              className="w-full p-4 text-left hover:bg-secondary"
              onClick={submit}
            >
              {shouldShowEmptyState(search) ? "No matches." : "Search unavailable."} Continue with “
              {name}”
            </button>
          )}
        </div>
      )}
    </div>
  );
}
