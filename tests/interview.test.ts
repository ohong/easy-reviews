// §3 Interview engine UI (WS-C). Branch logic + contract are covered in
// contract.test.ts; these cover the rendered stepper behaviour (Playwright).
import { describe, expect, test } from "bun:test";
import {
  REQUIRED_RATING_MESSAGE,
  recordAnswer,
  replacePendingAdvance,
  toggleCappedSelection,
} from "@/app/review/[placeId]/_components/interview";
import { ratingBranchHeading } from "@/lib/types";

describe("Interview engine (UI)", () => {
  test("AC-INT-2: branch header matches the rating", () => {
    expect(ratingBranchHeading(5)).toBe("What made it good?");
    expect(ratingBranchHeading(4)).toBe("What made it good?");
    expect(ratingBranchHeading(3)).toBe("What worked, and what didn't?");
    expect(ratingBranchHeading(2)).toBe("What went wrong?");
    expect(ratingBranchHeading(1)).toBe("What went wrong?");
  });
  test("AC-INT-3: recording a later answer preserves earlier answers", () => {
    const rating = recordAnswer({}, "rating", 4);
    expect(recordAnswer(rating, "detail", "Coffee")).toEqual({
      rating: { value: 4, labels: undefined },
      detail: { value: "Coffee", labels: undefined },
    });
  });
  test("AC-INT-4: multi-select never exceeds three choices", () => {
    const selected = ["food", "service", "value"];
    expect(toggleCappedSelection(selected, "ambiance")).toBe(selected);
    expect(toggleCappedSelection(selected, "service")).toEqual([
      "food",
      "value",
    ]);
  });
  test("rapid choices replace the pending advance instead of advancing twice", () => {
    let nextTimer = 0;
    const timers = new Map<number, () => void>();
    const schedule = (advance: () => void) => {
      const timer = ++nextTimer;
      timers.set(timer, advance);
      return timer;
    };
    const clear = (timer: number) => timers.delete(timer);
    let advances = 0;
    let pending = replacePendingAdvance(null, clear, schedule, () => advances++);
    pending = replacePendingAdvance(pending, clear, schedule, () => advances++);
    for (const advance of timers.values()) advance();
    expect(pending).toBe(2);
    expect(advances).toBe(1);
  });
  test.todo("AC-INT-5: optional free-text is skippable; interview still completes", () => {});
  test("AC-INT-6: empty submit uses the approved required-rating message", () => {
    expect(REQUIRED_RATING_MESSAGE).toBe(
      "Add at least a rating so we have something to work from.",
    );
  });
  test.todo("AC-INT-7: question set cached per place_id (no 2nd generation within TTL; stale regenerates)", () => {});
  test.todo("AC-INT-8: recurring review theme surfaces in themes/questions; no-reviews place still valid", () => {});
  test.todo("AC-INT-9: P50 interview completion < 60s (first render → generate tap)", () => {});
});
