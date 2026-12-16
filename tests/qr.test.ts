// §7 Business QR self-serve (WS-F).
import { generateQrAction } from "@/app/for-business/actions";
import { describe, expect, test } from "bun:test";

describe("Business QR self-serve", () => {
  test.todo("AC-QR-1: business self-search returns candidates; selection fixes place_id", () => {});
  test.todo("AC-QR-2: QR + link both encode /review?placeId=<id> exactly", () => {});
  test.todo("AC-QR-3: QR downloadable as PNG (and/or SVG), scans to correct URL", () => {});
  test.todo("AC-QR-4: 'Copy link' puts /review?placeId=… on clipboard", () => {});
});

test("QR links open the selected listing or preserve a manually entered name", async () => {
  const listing = await generateQrAction({ placeId: "ChIJ_test" });
  const manual = await generateQrAction({ name: "Maple & Moss Café, Toronto" });
  if (!listing.ok || !manual.ok) throw new Error("QR generation failed");
  expect(new URL(listing.url).search).toBe("?placeId=ChIJ_test");
  expect(new URL(manual.url).pathname).toBe("/review/manual");
  expect(new URL(manual.url).searchParams.get("name")).toBe("Maple & Moss Café, Toronto");
  expect(manual.png).toStartWith("data:image/png;base64,");
  expect(manual.svg).toContain("<svg");
});
