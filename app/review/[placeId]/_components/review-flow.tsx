"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Interview } from "./interview";
import { Result } from "./result";
import { getSessionId } from "@/lib/session";
import { quickDraft } from "@/lib/quick-review";
import { generateReviewAction, prepareInterviewAction } from "../actions";
import type { InterviewAnswers, QuestionSet } from "@/lib/types";
import type { PlaceChoice } from "@/app/actions";

type Draft = { reviewId?: string; text: string; rating: number; answers: InterviewAnswers };

export function ReviewFlow({
  place,
  needsConfirm,
  tailored,
  example,
}: {
  place: PlaceChoice;
  needsConfirm: boolean;
  tailored: boolean;
  example: boolean;
}) {
  const [confirm, setConfirm] = useState(needsConfirm);
  const [questions, setQuestions] = useState<QuestionSet>();
  const [quick, setQuick] = useState(!tailored);
  const [draft, setDraft] = useState<Draft>();
  const [editing, setEditing] = useState(false);
  const [submitting, startSubmit] = useTransition();
  const [error, setError] = useState("");
  const started = useRef(false);
  const submitKey = useRef<{ answersJson: string; key: string } | null>(null);
  const { placeId, mainText: name, secondaryText } = place;

  useEffect(() => {
    if (confirm || quick || !placeId || started.current) return;
    started.current = true;
    prepareInterviewAction(placeId)
      .then((res) => {
        if (
          res.ok &&
          res.questionSet.questions.length > 1 &&
          res.questionSet.questions.every(
            (q) => q.type === "rating" || q.type === "text" || q.options?.length,
          )
        )
          setQuestions(res.questionSet);
        else setQuick(true);
      })
      .catch(() => setQuick(true));
  }, [confirm, placeId, quick]);

  function complete(answers: InterviewAnswers, rating: number) {
    setError("");
    if (draft && JSON.stringify(answers) === JSON.stringify(draft.answers)) {
      setEditing(false);
      return;
    }
    if (quick) {
      setDraft({ text: quickDraft(name, rating, answers), rating, answers });
      setEditing(false);
      return;
    }
    const answersJson = JSON.stringify({ rating, answers });
    if (submitKey.current?.answersJson !== answersJson) {
      submitKey.current = { answersJson, key: crypto.randomUUID() };
    }
    const idempotencyKey = submitKey.current.key;
    startSubmit(async () => {
      try {
        const res = await generateReviewAction({
          placeId,
          rating,
          answers,
          sessionId: getSessionId(),
          idempotencyKey,
        });
        if (!res.ok) return setError(res.error);
        setDraft({ ...res, answers });
        setEditing(false);
      } catch {
        setError("We couldn’t make your draft. Your answers are still here. Try again.");
      }
    });
  }

  return (
    <>
      <div className="mb-4 sm:mb-7">
        <div className="inline-flex min-h-9 max-w-full items-center justify-center gap-2 font-medium">
          <Icon name="pin" className="size-5 shrink-0" />
          <span className="wrap-anywhere">{name}</span>
        </div>
        {secondaryText && <p className="text-sm text-muted-foreground">{secondaryText}</p>}
        {placeId && secondaryText && (
          <span className="maps-credit" translate="no">
            Google Maps
          </span>
        )}
      </div>
      {confirm ? (
        <>
          <h1 className="question">Is this the right place?</h1>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link className="quiet" href="/">
              Change place
            </Link>
            <button className="primary-action" onClick={() => setConfirm(false)}>
              Review this place <Icon name="arrow" />
            </button>
          </div>
        </>
      ) : (
        <>
          <div hidden={Boolean(draft && !editing)}>
            <Interview
              name={name}
              category={place.category ?? ""}
              questionSet={quick ? undefined : questions}
              preparing={!quick && !questions}
              useQuick={() => setQuick(true)}
              onComplete={complete}
              submitting={submitting}
              error={error}
            />
          </div>
          {draft && (
            <div hidden={editing}>
              <Result
                key={draft.reviewId ?? JSON.stringify(draft.answers)}
                reviewId={draft.reviewId}
                place={place}
                initialText={draft.text}
                rating={draft.rating}
                answers={draft.answers}
                example={example}
                onBack={() => setEditing(true)}
              />
            </div>
          )}
        </>
      )}
    </>
  );
}
