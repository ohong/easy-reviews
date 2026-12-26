import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const page = readFileSync(
  new URL("../app/for-business/page.tsx", import.meta.url),
  "utf8",
);
const studio = readFileSync(
  new URL(
    "../app/for-business/_components/business-qr-studio.tsx",
    import.meta.url,
  ),
  "utf8",
);

describe("merchant review solicitation policy", () => {
  test("merchant-facing product copy is sentiment-neutral", () => {
    expect(`${page}\n${studio}`.toLowerCase().includes("happy customers")).toBe(
      false,
    );
    expect(page.includes("Invite customers to share")).toBe(true);
    expect(page.includes("an honest review")).toBe(true);
  });

  test("all four use rules appear before the first download", () => {
    const rules = [
      "regardless of the sentiment you expect",
      "Do not offer incentives or rewards",
      "Do not pressure customers while they are on the premises",
      "Do not require a rating or review, or ask for specific wording",
    ];
    for (const rule of rules) expect(studio.includes(rule)).toBe(true);

    const policyIndex = studio.indexOf("Keep review requests fair");
    const signIndex = studio.indexOf("<CounterSign");
    const downloadIndex = studio.indexOf("download={`easy-reviews-");
    expect(policyIndex).toBeGreaterThan(-1);
    expect(signIndex).toBeGreaterThan(policyIndex);
    expect(downloadIndex).toBeGreaterThan(policyIndex);
  });

  test("links merchants to the Google review policy", () => {
    expect(
      studio.includes("https://support.google.com/business/answer/7400114"),
    ).toBe(true);
  });
});
