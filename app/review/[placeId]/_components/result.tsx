"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { StarDisplay } from "@/components/ui/star-rating";
import { writeReviewUrl, type InterviewAnswers } from "@/lib/types";
import { quickDraft } from "@/lib/quick-review";
import { getSessionId } from "@/lib/session";
import type { PlaceChoice } from "@/app/actions";
import {
  markHandoffAttemptedAction,
  regenerateReviewAction,
  saveFinalTextAction,
} from "../actions";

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
  const editor = useRef<HTMLTextAreaElement>(null);
  const url = place.placeId
    ? writeReviewUrl(place.placeId)
    : "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(place.mainText);

  function change(value: string) {
    setText(value);
    setStatus("idle");
    setError("");
  }

  async function persist(value: string) {
    if (!reviewId) return;
    try {
      const result = await saveFinalTextAction({
        reviewId,
        finalText: value,
        sessionId: getSessionId(),
      });
      if (!result.ok) setError(result.error);
    } catch {
      setError("Your changes couldn’t be saved. You can still copy the text.");
    }
  }

  function rewrite() {
    startTransition(async () => {
      try {
        if (reviewId) {
          const res = await regenerateReviewAction({
            reviewId,
            sessionId: getSessionId(),
            avoid: text,
          });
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
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      editor.current?.select();
      setStatus("manual");
      return;
    }
    setStatus("copied");
  }

  async function copy() {
    // Both APIs need the original click, before the clipboard promise settles.
    void copyText();
    if (example) return;
    window.open(url, "_blank", "noopener,noreferrer");
    if (reviewId) {
      await persist(text);
      await markHandoffAttemptedAction({ reviewId, sessionId: getSessionId() }).catch(() => {});
    }
  }

  return (
    <div className="step">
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
        onBlur={() => void persist(text)}
      />
      <div className="my-2 flex flex-wrap items-center justify-between gap-x-2">
        <button className="quiet" disabled={pending} onClick={onBack}>
          <Icon name="arrow" className="size-4 rotate-180" />
          Edit answers
        </button>
        <div className="flex gap-4">
          {undo !== undefined && (
            <button
              className="quiet"
              onClick={() => {
                change(undo);
                void persist(undo);
                setUndo(undefined);
                setAlternate(!alternate);
              }}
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
      <button className="primary-action w-full" onClick={copy} disabled={!text.trim() || pending}>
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
