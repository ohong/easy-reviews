// One lossless RGB image for both files. PDF's PNG predictor can read the same
// deflated scanlines as PNG, so there's no second render or JPEG conversion.
export const dpi = 300;

function uint32(value: number) {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value);
  return bytes;
}

function chunk(name: string, data: Uint8Array) {
  const bytes = new Uint8Array(4 + data.length);
  bytes.set(new TextEncoder().encode(name));
  bytes.set(data, 4);
  // PNG CRC-32 covers the type and data, excluding the length.
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return new Blob([uint32(data.length), bytes, uint32(~crc)]);
}

function png(width: number, height: number, image: Uint8Array) {
  const density = uint32(Math.round(dpi / 0.0254)); // pixels per metre
  return new Blob(
    [
      new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk("IHDR", new Uint8Array([...uint32(width), ...uint32(height), 8, 2, 0, 0, 0])),
      chunk("pHYs", new Uint8Array([...density, ...density, 1])),
      chunk("IDAT", image),
      chunk("IEND", new Uint8Array()),
    ],
    { type: "image/png" },
  );
}

function pdf(width: number, height: number, image: ArrayBuffer) {
  const w = (width * 72) / dpi;
  const h = (height * 72) / dpi;
  const paint = `q ${w} 0 0 ${h} 0 0 cm /Sign Do Q`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Sign 4 0 R >> >> /Contents 5 0 R >>`,
    new Blob([
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 `,
      `/Filter /FlateDecode /DecodeParms << /Predictor 15 /Columns ${width} /Colors 3 >> /Length ${image.byteLength} >>\nstream\n`,
      image,
      "\nendstream",
    ]),
    `<< /Length ${paint.length} >>\nstream\n${paint}\nendstream`,
  ];

  const parts = [new Blob(["%PDF-1.4\n%âãÏÓ\n"])];
  let offset = parts[0].size;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  objects.forEach((object, index) => {
    xref += `${String(offset).padStart(10, "0")} 00000 n \n`;
    const part = new Blob([`${index + 1} 0 obj\n`, object, "\nendobj\n"]);
    parts.push(part);
    offset += part.size;
  });
  return new Blob(
    [...parts, xref, `trailer\n<< /Size ${parts.length} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`],
    { type: "application/pdf" },
  );
}

export async function printFiles({ width, height, data }: Pick<ImageData, "width" | "height" | "data">) {
  // The artwork is opaque. Each row starts with PNG filter byte 0 (None).
  const rgb = new Uint8Array(height * (1 + width * 3));
  let src = 0;
  let dst = 0;
  for (let y = 0; y < height; y++) {
    dst++;
    for (let x = 0; x < width; x++) {
      rgb[dst++] = data[src++];
      rgb[dst++] = data[src++];
      rgb[dst++] = data[src++];
      src++;
    }
  }
  const compressed = new Blob([rgb]).stream().pipeThrough(new CompressionStream("deflate"));
  const image = await new Response(compressed).arrayBuffer();
  return { pdf: pdf(width, height, image), png: png(width, height, new Uint8Array(image)) };
}
