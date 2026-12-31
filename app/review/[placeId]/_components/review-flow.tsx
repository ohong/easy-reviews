"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Interview } from "./interview";
import { Result } from "./result";
import { quickDraft } from "@/lib/quick-review";
import { useTailoredInterview, type Draft } from "./tailored-review";
import type { InterviewAnswers } from "@/lib/types";
import type { PlaceChoice } from "@/app/actions";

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
  const [draft, setDraft] = useState<Draft>();
  const [editing, setEditing] = useState(false);
  const { placeId, mainText: name, secondaryText } = place;
  const interview = useTailoredInterview(tailored && !confirm ? placeId : null, showDraft);

  function showDraft(next: Draft) {
    setDraft(next);
    setEditing(false);
  }

  function complete(answers: InterviewAnswers, rating: number) {
    interview?.clearError();
    if (draft && rating === draft.rating && JSON.stringify(answers) === JSON.stringify(draft.answers)) {
      setEditing(false);
    } else if (interview) {
      interview.generate(answers, rating);
    } else {
      showDraft({ text: quickDraft(name, rating, answers), rating, answers });
    }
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
              questionSet={interview?.questions}
              preparing={Boolean(interview && !interview.questions)}
              useQuick={() => interview?.skip()}
              onComplete={complete}
              submitting={interview?.submitting ?? false}
              error={interview?.error ?? ""}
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
