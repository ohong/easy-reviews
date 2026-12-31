import { useEffect, useLayoutEffect, useRef, useState, useTransition, type FocusEvent } from "react";
import type { InterviewAnswers, QuestionSet } from "@/lib/types";
import { getSessionId } from "@/lib/session";
import {
  generateReviewAction,
  prepareInterviewAction,
  markHandoffAttemptedAction,
  regenerateReviewAction,
  saveFinalTextAction,
} from "../actions";

export type Draft = { reviewId?: string; text: string; rating: number; answers: InterviewAnswers };

export function useTailoredInterview(placeId: string | null, showDraft: (draft: Draft) => void) {
  const [submitting, startSubmit] = useTransition();
  const [error, setError] = useState("");
  const [questions, setQuestions] = useState<QuestionSet>();
  const [quick, setQuick] = useState(false);
  const submitKey = useRef<{ answersJson: string; key: string } | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!placeId || started.current) return;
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
  }, [placeId]);

  if (!placeId || quick) return null;

  function generate(answers: InterviewAnswers, rating: number) {
    const answersJson = JSON.stringify({ rating, answers });
    if (submitKey.current?.answersJson !== answersJson) {
      submitKey.current = { answersJson, key: crypto.randomUUID() };
    }
    const idempotencyKey = submitKey.current.key;
    startSubmit(async () => {
      try {
        const res = await generateReviewAction({
          placeId,
          idempotencyKey,
          answers,
          rating,
          sessionId: getSessionId(),
        });
        if (!res.ok) return setError(res.error);
        showDraft({ ...res, answers });
      } catch {
        setError("We couldn’t make your draft. Your answers are still here. Try again.");
      }
    });
  }

  return {
    questions,
    submitting,
    error,
    clearError: () => setError(""),
    skip: () => setQuick(true),
    generate,
  };
}

export function useSavedReview(reviewId: string | undefined, initialText: string) {
  const [failedSave, setFailedSave] = useState<string>();
  const lastSave = useRef<{ text: string } | null>({ text: initialText });
  const deferredEdit = useRef<{
    action: Element;
    editor: HTMLTextAreaElement;
    save: typeof save;
  } | null>(null);
  const revision = useRef(0);

  useLayoutEffect(() => {
    // A successful save can remove the focused Retry button without firing onBlur.
    const edit = deferredEdit.current;
    if (edit && !edit.action.isConnected) void edit.save(edit.editor.value);
  }, [failedSave]);

  if (!reviewId) return null;

  const owner = () => ({ reviewId, sessionId: getSessionId() });
  // A timed-out upload can reach the server after its retry.
  const nextWrite = () => ({ ...owner(), revision: ++revision.current });

  async function save(text: string) {
    deferredEdit.current = null;
    // Clicking Copy while editing can request the same save twice.
    if (lastSave.current?.text === text) return;
    const attempt = { text };
    lastSave.current = attempt;
    let ok = false;
    try {
      const result = await saveFinalTextAction({ ...nextWrite(), finalText: text });
      ok = result.ok;
    } catch {
      // A lost connection has the same recovery as a rejected edit.
    }
    if (lastSave.current !== attempt) return;
    if (!ok) lastSave.current = null;
    setFailedSave(ok ? undefined : text);
  }

  async function rephrase(avoid: string) {
    deferredEdit.current = null;
    try {
      const result = await regenerateReviewAction({ ...nextWrite(), avoid, idempotencyKey: crypto.randomUUID() });
      if (result.ok) {
        // Rephrasing also updates the stored draft.
        lastSave.current = { text: result.text };
        setFailedSave(undefined);
      }
      return result;
    } catch (error) {
      // The server may have replaced the draft before the response was lost.
      lastSave.current = null;
      throw error;
    }
  }

  async function handoff(text: string) {
    void save(text);
    try {
      await markHandoffAttemptedAction(owner());
    } catch {
      // Analytics must never block copying or saving the review.
    }
  }

  function onBlur({ target, relatedTarget }: FocusEvent<HTMLDivElement>) {
    const editor = target instanceof HTMLTextAreaElement ? target : deferredEdit.current?.editor;
    if (!editor || editor.readOnly) return;
    // Let the action save its own result unless focus leaves without a click.
    const action = relatedTarget?.closest("[data-draft-action]");
    if (action) {
      deferredEdit.current = { action, editor, save };
      return;
    }
    deferredEdit.current = null;
    const text = editor.value;
    // A pending save of different text supersedes the earlier failure.
    if (text === failedSave && lastSave.current === null) return;
    void save(text);
  }

  function renderWarning(text: string, pending: boolean) {
    if (failedSave === undefined) return null;
    return (
      <div className="mb-4 text-sm text-destructive">
        <span role="alert">Your changes couldn’t be saved. You can still copy the text.</span>{" "}
        <button
          data-draft-action
          className="quiet"
          disabled={pending}
          onClick={() => void save(text)}
        >
          Retry save
        </button>
      </div>
    );
  }

  return { save, rephrase, handoff, onBlur, renderWarning };
}
