"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { StarRating } from "@/components/ui/star-rating";
import { Icon } from "@/components/ui/icon";
import { quickQuestions } from "@/lib/quick-review";
import type { AnswerValue, InterviewAnswers, QuestionSet } from "@/lib/types";

import { ratingBranchHeading } from "@/lib/types";
export interface StoredAnswer {
  value: AnswerValue;
  labels?: string[];
}

export function recordAnswer(
  answers: Record<string, StoredAnswer>,
  id: string,
  value: AnswerValue,
  labels?: string[],
): Record<string, StoredAnswer> {
  return { ...answers, [id]: { value, labels } };
}

export function toggleCappedSelection(selected: string[], id: string, cap = 3): string[] {
  if (selected.includes(id)) return selected.filter((value) => value !== id);
  if (selected.length >= cap) return selected;
  return [...selected, id];
}

export function replacePendingAdvance<T>(
  pending: T | null,
  clear: (timer: T) => void,
  schedule: (advance: () => void) => T,
  advance: () => void,
): T {
  if (pending !== null) clear(pending);
  return schedule(advance);
}

export const REQUIRED_RATING_MESSAGE = "Add at least a rating so we have something to work from.";

export function Interview({
  name,
  category,
  questionSet,
  onComplete,
  submitting,
  error,
  preparing,
  useQuick,
}: {
  name: string;
  category: string;
  questionSet?: QuestionSet;
  onComplete: (answers: InterviewAnswers, rating: number) => void;
  submitting: boolean;
  error: string;
  preparing: boolean;
  useQuick: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [rating, setRating] = useState(0);
  const [values, setValues] = useState<Record<string, StoredAnswer>>({});
  const advance = useRef<number | null>(null);
  function cancelAdvance() {
    if (advance.current !== null) window.clearTimeout(advance.current);
    advance.current = null;
  }
  useEffect(
    () => () => {
      if (advance.current !== null) window.clearTimeout(advance.current);
    },
    [],
  );
  const [note, setNote] = useState("");
  const { questions } = questionSet ?? quickQuestions(name, rating, category);
  const q = questions[index];
  const last = index === questions.length - 1;
  const value = values[q.id]?.value;
  const selected = Array.isArray(value) ? value : [];

  if (preparing && index > 0) {
    return (
      <>
        <p role="status" className="flex items-center justify-center gap-3">
          <span className="spinner" />
          Getting questions for your visit…
        </p>
        <button className="quiet mt-4" onClick={useQuick}>
          Use quick questions instead
        </button>
      </>
    );
  }

  function rate(n: number) {
    if (!questionSet && rating !== n) {
      const options = quickQuestions(name, n, category).questions[1].options;
      const previous = values.details?.value;
      if (Array.isArray(previous)) {
        setValues(
          recordAnswer(
            {},
            "details",
            previous.filter((id) => options?.some((o) => o.id === id)),
          ),
        );
      }
    }
    setRating(n);
    setIndex(1);
  }

  function next() {
    cancelAdvance();
    if (!rating || submitting) return;
    if (!last) return setIndex(index + 1);
    const answers: InterviewAnswers = questions.map(({ id, prompt, type, options }) => {
      const value =
        type === "rating" ? rating : (values[id]?.value ?? (type === "multi" ? [] : ""));
      const labels = options
        ?.filter((o) => (Array.isArray(value) ? value.includes(o.id) : value === o.id))
        .map((o) => o.label);
      return { questionId: id, prompt, type, value, labels };
    });
    if (note.trim())
      answers.push({
        questionId: "note",
        prompt: "Anything else?",
        type: "text",
        value: note.trim(),
      });
    onComplete(answers, rating);
  }

  return (
    <fieldset disabled={submitting} className="min-w-0">
      <div
        className="mx-auto mb-4 flex max-w-44 gap-1.5"
        role="progressbar"
        aria-label="Question"
        aria-valuenow={index + 1}
        aria-valuemin={1}
        aria-valuemax={questions.length}
      >
        {questions.map((item, i) => (
          <span
            key={item.id}
            className={`h-1 flex-1 rounded-full ${i <= index ? "bg-primary" : "bg-primary/15"}`}
          />
        ))}
      </div>
      <div key={q.id} className="step">
        <h1 className="question" aria-live="polite">
          {q.type === "rating"
            ? "How was your visit?"
            : !questionSet
              ? ratingBranchHeading(rating)
              : q.prompt}
        </h1>
        {q.helpText && <p className="mt-3 text-muted-foreground">{q.helpText}</p>}
        {q.type === "rating" ? (
          <>
            <StarRating value={rating} onChange={rate} />
            {!rating && <p className="sr-only">{REQUIRED_RATING_MESSAGE}</p>}
          </>
        ) : q.type === "text" ? (
          <textarea
            aria-label={q.prompt}
            className="writing mt-7"
            value={String(value ?? "")}
            maxLength={400}
            onChange={(e) => setValues(recordAnswer(values, q.id, e.target.value))}
            placeholder="Share a detail from your visit"
          />
        ) : (
          <>
            <p className="mt-2 mb-4 text-muted-foreground">
              {q.type === "multi" ? "Pick up to three." : "Pick one."}
            </p>
            <div className="choices flex flex-wrap justify-center gap-2.5">
              {q.options?.map((option) => {
                const active =
                  q.type === "multi" ? selected.includes(option.id) : value === option.id;
                return (
                  <button
                    type="button"
                    key={option.id}
                    aria-pressed={active}
                    className="choice"
                    disabled={q.type === "multi" && !active && selected.length >= 3}
                    onClick={() => {
                      if (q.type === "single") {
                        setValues(recordAnswer(values, q.id, option.id));
                        if (!last)
                          advance.current = replacePendingAdvance(
                            advance.current,
                            window.clearTimeout,
                            (fn) => window.setTimeout(fn, 180),
                            () => {
                              advance.current = null;
                              setIndex(index + 1);
                            },
                          );
                      } else {
                        setValues(
                          recordAnswer(values, q.id, toggleCappedSelection(selected, option.id)),
                        );
                      }
                    }}
                  >
                    {active && <Icon name="check" className="size-4" />}
                    {option.label}
                  </button>
                );
              })}
            </div>
            {!questionSet && (
              <textarea
                className="writing mt-4"
                rows={3}
                maxLength={400}
                value={note}
                aria-label="Additional details"
                placeholder="Add a detail (optional)"
                onChange={(e) => setNote(e.target.value)}
              />
            )}
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-4 text-destructive">
          {error}
        </p>
      )}
      {index === 0 ? (
        <Link href="/" className="quiet">
          Change place
        </Link>
      ) : (
        <div className="mt-4 flex items-center justify-between">
          <button
            type="button"
            className="quiet"
            onClick={() => {
              cancelAdvance();
              setIndex(index - 1);
            }}
          >
            <Icon name="arrow" className="size-4 rotate-180" />
            Back
          </button>
          <button type="button" className="primary-action" onClick={next}>
            {submitting
              ? "Drafting…"
              : last
                ? "See my draft"
                : q.type === "single" && !value
                  ? "Skip"
                  : "Next"}
            {!submitting && <Icon name="arrow" />}
          </button>
        </div>
      )}
    </fieldset>
  );
}
