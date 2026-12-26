// §7 Business QR self-serve (WS-F).
import { generateQrAction } from "@/app/for-business/actions";
import { generateQrAction as browserQr } from "@/cloudflare/browser";
import { printQrGrid, qrSize } from "@/lib/business-qr";
import { describe, expect, test } from "bun:test";

describe("Business QR self-serve", () => {
  test.todo("AC-QR-1: business self-search returns candidates; selection fixes place_id", () => {});
  test.todo("AC-QR-3: QR downloadable as PNG (and/or SVG), scans to correct URL", () => {});
  test.todo("AC-QR-4: 'Copy link' puts /review?placeId=… on clipboard", () => {});
});

test("QR links open the selected listing or preserve a manually entered name", async () => {
  const listing = await generateQrAction({ placeId: "ChIJ_test" });
  const manual = await generateQrAction({ name: "Maple & Moss Café, Toronto" });
  if (!listing.ok || !manual.ok) throw new Error("QR generation failed");
  expect(listing.url).toBe("https://easy-reviews.ohong.workers.dev/review?placeId=ChIJ_test");
  expect(new URL(manual.url).origin).toBe("https://easy-reviews.ohong.workers.dev");
  expect(new URL(manual.url).pathname).toBe("/review/manual");
  expect(new URL(manual.url).searchParams.get("name")).toBe("Maple & Moss Café, Toronto");
  expect(manual.png).toStartWith("data:image/png;base64,");
  expect(manual.svg).toContain("<svg");
});

test("Cloudflare and server QR links keep the same public origin and exact branch", async () => {
  const branch = { name: "Sushi One", placeId: "ChIJ7970DGUtK4gRloRJTDyYF-Q" };
  for (const generate of [browserQr, generateQrAction]) {
    const qr = await generate(branch);
    if (!qr.ok) throw new Error("QR generation failed");
    expect(qr.url).toBe(
      "https://easy-reviews.ohong.workers.dev/review/manual?name=Sushi+One&placeId=ChIJ7970DGUtK4gRloRJTDyYF-Q",
    );
  }
});

test("the standalone preview leaves room for multilingual branch codes at 1×", async () => {
  for (const name of [
    "مَقهَى الزُّهُور والتوابل — فرع المدينة ٢",
    "ร้านกาแฟสดคั่วบด โรงคั่วกาแฟและขนมอบ",
    "京都書房".repeat(20),
  ]) {
    const qr = await browserQr({ name, placeId: "ChIJ_fixture_South-000_2" });
    const { step } = printQrGrid(qr.url, qrSize.preview);
    expect(step).toBeGreaterThanOrEqual(2);
  }
});
