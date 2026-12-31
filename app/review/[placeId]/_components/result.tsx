"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { StarDisplay } from "@/components/ui/star-rating";
import { writeReviewUrl, type InterviewAnswers } from "@/lib/types";
import { quickDraft } from "@/lib/quick-review";
import type { PlaceChoice } from "@/app/actions";
import { useSavedReview } from "./tailored-review";

export function Result({
  reviewId,
  place,
  initialText,
  rating,
  answers,
  example,
  onBack,
}: {
  reviewId?: string;
  place: PlaceChoice;
  initialText: string;
  rating: number;
  answers: InterviewAnswers;
  example: boolean;
  onBack: () => void;
}) {
  const [text, setText] = useState(initialText);
  const [alternate, setAlternate] = useState(false);
  const [undo, setUndo] = useState<string>();
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");
  const [error, setError] = useState("");
  const saved = useSavedReview(reviewId, initialText);
  const editor = useRef<HTMLTextAreaElement>(null);
  const copyId = useRef(0);
  const url = place.placeId
    ? writeReviewUrl(place.placeId)
    : "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(place.mainText);

  function change(value: string) {
    copyId.current++;
    setText(value);
    setStatus("idle");
    setError("");
  }

  function restore(value: string, useAlternate = false) {
    change(value);
    setUndo(undefined);
    setAlternate(useAlternate);
    void saved?.save(value);
  }

  function rewrite() {
    copyId.current++;
    startTransition(async () => {
      try {
        if (saved) {
          const res = await saved.rephrase(text);
          if (!res.ok) return setError(res.error);
          change(res.text);
        } else {
          change(quickDraft(place.mainText, rating, answers, !alternate));
          setAlternate(!alternate);
        }
        setUndo(text);
      } catch {
        setError("Couldn’t rephrase. Your draft is unchanged. Try again.");
      }
    });
  }

  async function copyText() {
    const id = ++copyId.current;
    try {
      await navigator.clipboard.writeText(text);
      if (id === copyId.current) setStatus("copied");
    } catch {
      if (id !== copyId.current) return;
      editor.current?.select();
      setStatus("manual");
    }
  }

  function copy() {
    // Both APIs need the original click, before the clipboard promise settles.
    void copyText();
    if (example) return;
    try {
      window.open?.(url, "_blank", "noopener,noreferrer");
    } catch {
      // Some embedded browsers throw on popups. The Maps link is still available.
    }
    void saved?.handoff(text);
  }

  return (
    <div className="step" onBlur={saved?.onBlur}>
      <h1 className="question">
        Your <em>draft</em>
      </h1>
      <div className="my-3">
        <StarDisplay value={rating} />
      </div>
      <textarea
        className="writing"
        aria-label="Your review"
        ref={editor}
        rows={5}
        maxLength={2000}
        readOnly={pending}
        value={text}
        onChange={(e) => {
          change(e.target.value);
          setUndo(undefined);
        }}
      />
      <div className="my-2 flex flex-wrap items-center justify-between gap-x-2">
        <button className="quiet" disabled={pending} onClick={onBack}>
          <Icon name="arrow" className="size-4 rotate-180" />
          Edit answers
        </button>
        <div className="ml-auto flex flex-wrap gap-3">
          {text !== initialText && (
            <button
              className="quiet min-w-11"
              data-draft-action
              onClick={() => restore(initialText)}
              disabled={pending}
            >
              Reset
            </button>
          )}
          {undo !== undefined && (
            <button
              className="quiet min-w-11"
              onClick={() => restore(undo, !alternate)}
              disabled={pending}
            >
              Undo
            </button>
          )}
          <button className="quiet" onClick={rewrite} disabled={pending}>
            <Icon name="retry" className="size-4" />
            {pending ? "Rephrasing…" : "Rephrase"}
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="mb-4 text-destructive">
          {error}
        </p>
      )}
      {saved?.renderWarning(text, pending)}
      <button
        data-draft-action
        className="primary-action w-full"
        onClick={copy}
        disabled={!text.trim() || pending}
      >
        <Icon name={status === "copied" ? "check" : "copy"} />
        {example ? (status === "copied" ? "Copied" : "Copy example") : "Copy & open Google Maps"}
      </button>
      <p className="mt-4 text-sm text-muted-foreground" role="status">
        {status === "manual"
          ? "Couldn’t copy automatically. Copy the selected text manually."
          : example
            ? "This is a practice draft. Nothing will be posted."
            : (status === "copied" ? "Copied. " : "") +
              (place.placeId
                ? "Paste your review and set your stars on Google."
                : "Choose the right listing in Maps, then paste your review and set your stars.")}
      </p>
      {example ? (
        <Link href="/" className="quiet mt-2">
          Review a real place <Icon name="arrow" />
        </Link>
      ) : (
        status !== "idle" && (
          <a className="quiet mt-2" href={url} target="_blank" rel="noopener noreferrer">
            Open Google Maps <Icon name="external" className="size-4" />
          </a>
        )
      )}
    </div>
  );
}
