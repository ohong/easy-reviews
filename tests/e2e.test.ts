// The two launch journeys run against the production build in tests/launch.mjs.
import { describe, test } from "bun:test";

describe("Cross-cutting (non-functional)", () => {
  test.todo("AC-NFR-1: no secret leakage to client (see AC-RES-8)", () => {});
  test.todo("AC-NFR-2: missing Places category/reviews → 'from scratch' path, no crash", () => {});
  test.todo("AC-NFR-3: flows usable at 375px width", () => {});
  test.todo("AC-NFR-4: visible copy matches docs/copy.md; never 'AI writes your reviews'", () => {});
  test.todo("AC-NFR-5: interview stepper/chips keyboard-navigable; rating labelled", () => {});
  test.todo("AC-NFR-6: no code path autoposts to Google on the user's behalf", () => {});
  test.todo("AC-NFR-7: no bulk/loop submission endpoint exists", () => {});
});
