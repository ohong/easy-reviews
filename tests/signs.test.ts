import { expect, test } from "bun:test";
import { crc32, inflateSync } from "node:zlib";
import { businessQr, printQrGrid } from "@/lib/business-qr";
import { layouts, wrapName } from "@/lib/counter-sign";
import { dpi, printFiles } from "@/lib/print-files";

test("a long business name wraps at words and preserves whole graphemes", () => {
  const measure = (line: string) => line.length;
  expect(wrapName("Maple & Moss Café", 9, measure)).toEqual(["Maple &", "Moss Café"]);
  expect(wrapName("Wildwood Bakery North", 16, measure)).toEqual([
    "Wildwood",
    "Bakery North",
  ]);
  const name = "茶房e\u0301🌿".repeat(33);
  const lines = wrapName(name, 7, measure);
  expect(lines.join("")).toBe(name);
  for (const line of lines) {
    expect(line.length).toBeLessThanOrEqual(7);
    expect(line).not.toMatch(/^\p{Mark}|\p{Surrogate}/u);
  }
});

test("both signs protect the quiet zone for short and dense review links", async () => {
  for (const destination of [
    { name: "K" },
    { name: "家".repeat(200), placeId: "ChIJ_" + "a9-_B".repeat(59) },
  ]) {
    const { url } = await businessQr(destination);
    for (const { width, height, qr } of Object.values(layouts)) {
      const { modules, step, inset } = printQrGrid(url, qr.size);
      expect(Number.isInteger(step)).toBe(true);
      expect(step).toBeGreaterThanOrEqual(5);
      expect(inset).toBeGreaterThanOrEqual(4 * step);
      expect(qr.size - inset - modules.size * step).toBeGreaterThanOrEqual(4 * step);
      expect(qr.x + qr.size).toBeLessThanOrEqual(width * dpi);
      expect(qr.y + qr.size).toBeLessThanOrEqual(height * dpi);
    }
  }
});

for (const layout of ["portrait", "landscape"] as const) {
  test(`${layout} exports share a lossless 5 × 7 inch image at 300 dpi`, async () => {
    const width = layouts[layout].width * dpi;
    const height = layouts[layout].height * dpi;
    const data = new Uint8ClampedArray(width * height * 4);
    data.set([10, 20, 30, 255]);
    data.set([40, 50, 60, 255], data.length - 4);

    const files = await printFiles({ width, height, data });
    const png = Buffer.from(await files.png.arrayBuffer());
    const pdf = Buffer.from(await files.pdf.arrayBuffer());
    const chunks = new Map<string, Buffer>();
    for (let offset = 8; offset < png.length; ) {
      const end = offset + 8 + png.readUInt32BE(offset);
      const type = png.toString("ascii", offset + 4, offset + 8);
      expect(crc32(png.subarray(offset + 4, end))).toBe(png.readUInt32BE(end));
      chunks.set(type, png.subarray(offset + 8, end));
      offset = end + 4;
    }
    const header = chunks.get("IHDR")!;
    const density = chunks.get("pHYs")!;
    const portrait = layout === "portrait";
    expect([header.readUInt32BE(0), header.readUInt32BE(4)]).toEqual(
      portrait ? [1500, 2100] : [2100, 1500],
    );
    expect([density.readUInt32BE(0), density.readUInt32BE(4), density[8]]).toEqual([11811, 11811, 1]);

    const image = chunks.get("IDAT")!;
    const rgb = inflateSync(image);
    expect(rgb.length).toBe(height * (width * 3 + 1));
    expect([...rgb.subarray(0, 4)]).toEqual([0, 10, 20, 30]);
    expect([...rgb.subarray(-3)]).toEqual([40, 50, 60]);
    expect(pdf.includes(`/MediaBox [0 0 ${portrait ? "360 504" : "504 360"}]`)).toBe(true);
    expect(pdf.includes(image)).toBe(true);
  });
}
