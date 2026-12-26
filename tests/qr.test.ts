// §7 Business QR self-serve (WS-F).
import { generateQrAction } from "@/app/for-business/actions";
import { generateQrAction as browserQr } from "@/cloudflare/browser";
import { printQrGrid, qrFileSlug, qrSize } from "@/lib/business-qr";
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

test("download names distinguish branches without adding an address to manual entries", () => {
  const name = "Maple & Moss Cafe\u0301";
  expect(qrFileSlug(name, "25 Garden Lane, Cedar Bay")).toBe("maple-moss-café-25-garden-lane");
  expect(qrFileSlug(name, "9 Pier Road, Cedar Bay")).toBe("maple-moss-café-9-pier-road");
  expect(qrFileSlug(name, null)).toBe("maple-moss-café");
  expect(qrFileSlug("🍰", "../...")).toBe("business");
  expect(qrFileSlug("Café / Tea", "../x:1\u202e!?\\A\u0001, City")).toBe("café-tea-x-1-a");
  expect(qrFileSlug("書".repeat(80), "京都駅前，京都市")).toBe("書".repeat(40) + "-京都駅前");
});

test("short business names leave more room for the street within the filename limit", () => {
  const name = "Maple & Moss Café";
  expect(qrFileSlug(name, "123 Main Street North")).toBe("maple-moss-café-123-main-street-north");
  expect(qrFileSlug(name, "123 Main Street South")).toBe("maple-moss-café-123-main-street-south");
  for (const business of ["𐐨", "𐐨".repeat(100)]) {
    const slug = qrFileSlug(business, "𐐩".repeat(100));
    expect(Buffer.byteLength(`easy-reviews-${slug}-sign-5x7.pdf`)).toBe(251);
  }
});

test("a house number before the comma keeps the street but skips the city", () => {
  const name = "a".repeat(40);
  expect(qrFileSlug(name, "12, rue des Pins, Ville")).toBe(name + "-12-rue-des-pins");
  expect(qrFileSlug(name, "12, rue du Parc, Ville")).toBe(name + "-12-rue-du-parc");
  expect(qrFileSlug("茶", " １２ ， 東通り，東京")).toBe("茶-１２-東通り");
  expect(qrFileSlug("قهوة", "١٢، شارع النيل، القاهرة")).toBe("قهوة-١٢-شارع-النيل");
  expect(qrFileSlug("Tea", "12 Main St, Suite 4")).toBe("tea-12-main-st");
});
