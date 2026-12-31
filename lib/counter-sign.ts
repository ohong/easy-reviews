import { printQrGrid } from "./business-qr";
import { dpi, printFiles } from "./print-files";

export const layouts = {
  portrait: {
    label: "Portrait",
    headline: ["How was", "your visit?"],
    width: 5,
    height: 7,
    qr: { x: 285, y: 832, size: 930 },
  },
  landscape: {
    label: "Landscape",
    headline: ["Tell us about", "your visit."],
    width: 7,
    height: 5,
    qr: { x: 1040, y: 335, size: 980 },
  },
} as const;
export type Layout = keyof typeof layouts;
export const invitation = ["Scan to share an honest", "Google review."] as const;

type Context = CanvasRenderingContext2D;
const ink = "#183c2c";
const paper = "#fcf8ef";
const poppy = "#d9694a";

function sprig(ctx: Context) {
  ctx.save();
  ctx.translate(750, 152);
  ctx.fillStyle = paper;
  ctx.fillRect(-292, -75, 584, 16);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#507354";
    ctx.stroke(new Path2D("M 20 23 Q 138 -28 248 10"));
    ctx.fillStyle = "#507354";
    ctx.fill(new Path2D("M 64 5 Q 54 -52 119 -61 Q 120 -11 64 5 M 126 -5 Q 163 -59 214 -35 Q 183 4 126 -5"));
    ctx.fillStyle = "#90a96f";
    ctx.fill(new Path2D("M 90 0 Q 151 0 164 57 Q 98 53 90 0 M 180 -4 Q 238 1 257 49 Q 200 44 180 -4"));
    ctx.restore();
  }
  for (let i = 0; i < 7; i++) {
    ctx.rotate((2 * Math.PI) / 7);
    ctx.fillStyle = poppy;
    ctx.fill(new Path2D("M 0 0 C -17 -8 -53 -62 -13 -75 C 35 -89 36 -37 0 0"));
    ctx.fillStyle = "#bc4c33";
    ctx.fill(new Path2D("M 0 0 Q -17 -29 -9 -49 Q -8 -28 0 0"));
  }
  ctx.fillStyle = "#e6b33c";
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function awning(ctx: Context) {
  ctx.fillStyle = "#fff4d9";
  ctx.fillRect(0, 0, 2100, 141);
  for (let i = 0; i < 15; i++) {
    const x = i * 140;
    if (i % 2 === 0) {
      // Let the stripes fan out towards the scalloped edge, like the café on the street.
      const top = 1050 + (x - 1050) * 0.86;
      ctx.fillStyle = poppy;
      ctx.beginPath();
      ctx.moveTo(top, 0);
      ctx.lineTo(top + 140 * 0.86, 0);
      ctx.lineTo(x + 140, 141);
      ctx.lineTo(x, 141);
      ctx.fill();
    }
    ctx.fillStyle = i % 2 ? "#f1dfb8" : "#bd5036";
    ctx.beginPath();
    ctx.roundRect(x, 140, 140, 82, [0, 0, 70, 70]);
    ctx.fill();
  }
}

// Wrap on spaces where possible, breaking oversized words only between graphemes.
export function wrapName(name: string, width: number, measure: (line: string) => number) {
  const lines: string[] = [];
  let line = "";
  for (const word of name.trim().split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (measure(next) <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    if (measure(word) <= width) {
      line = word;
      continue;
    }
    line = "";
    const letters = typeof Intl.Segmenter === "function"
      ? Array.from(new Intl.Segmenter().segment(word), ({ segment }) => segment)
      : Array.from(word);
    for (const segment of letters) {
      if (line && measure(line + segment) > width) {
        lines.push(line);
        line = "";
      }
      line += segment;
    }
  }
  lines.push(line);
  // Avoid a lone short word on the last line of a centered name.
  for (let i = lines.length - 1; i > 0; i--) {
    while (lines[i - 1].includes(" ")) {
      const split = lines[i - 1].lastIndexOf(" ");
      const next = lines[i - 1].slice(split + 1) + " " + lines[i];
      if (measure(next) >= measure(lines[i - 1])) break;
      lines[i - 1] = lines[i - 1].slice(0, split);
      lines[i] = next;
    }
  }
  return lines;
}

function businessName(ctx: Context, name: string, font: string, x: number, y: number, width: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - width / 2, y - 110, width, 220);
  ctx.clip();
  for (let size = 72; size >= 20; size -= 4) {
    ctx.font = `600 ${size}px ${font}`;
    const lines = wrapName(name, width - 12, (line) => ctx.measureText(line).width);
    const step = size * 1.2;
    if (lines.length * step > 200) continue;
    const firstY = y - ((lines.length - 1) * step) / 2;
    // Unicode first-strong isolation keeps punctuation on the correct side of RTL names.
    lines.forEach((line, i) => ctx.fillText(`\u2068${line}\u2069`, x, firstY + i * step, width));
    ctx.restore();
    return;
  }
  throw new Error("Business name does not fit the sign");
}

function signature(ctx: Context, serif: string, x: number, y: number) {
  ctx.font = `600 47px ${serif}`;
  ctx.fillText("Easy Reviews", x, y);
  const gap = ctx.measureText("Easy Reviews").width / 2 + 32;
  ctx.fillStyle = "#8b9d72";
  for (const side of [-1, 1]) ctx.fillRect(x + side * gap, y, side * 90, 3);
}

function drawQr(ctx: Context, url: string, layout: Layout) {
  const { x, y, size } = layouts[layout].qr;
  const { modules, step, inset } = printQrGrid(url, size);
  ctx.fillStyle = "#fff";
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = "#000";
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (modules.get(row, col)) {
        ctx.fillRect(x + inset + col * step, y + inset + row * step, step, step);
      }
    }
  }
}

export async function counterSign(name: string, url: string, layout: Layout) {
  await document.fonts.ready;
  const fonts = getComputedStyle(document.documentElement);
  const serif = fonts.getPropertyValue("--font-serif") || "Georgia, serif";
  const sans = fonts.getPropertyValue("--font-sans") || "Arial, sans-serif";
  const { width, height, headline } = layouts[layout];
  const canvas = document.createElement("canvas");
  canvas.width = width * dpi;
  canvas.height = height * dpi;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Canvas unavailable");

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (layout === "portrait") {
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#8b9d72";
    ctx.beginPath();
    ctx.roundRect(84, 84, 1332, 1932, 40);
    ctx.stroke();
    sprig(ctx);
    businessName(ctx, name, sans, 750, 361, 1240);
    ctx.font = `500 155px ${serif}`;
    ctx.fillText(headline[0], 750, 555, 1240);
    ctx.font = `italic 500 172px ${serif}`;
    ctx.fillText(headline[1], 750, 713, 1240);
    ctx.font = `500 60px ${sans}`;
    ctx.fillText(invitation.join(" "), 750, 1852, 1240);
    signature(ctx, serif, 750, 1942);
  } else {
    awning(ctx);
    ctx.fillStyle = ink;
    businessName(ctx, name, sans, 526, 448, 896);
    ctx.font = `500 138px ${serif}`;
    ctx.fillText(headline[0], 526, 665, 910);
    ctx.font = `italic 500 161px ${serif}`;
    ctx.fillText(headline[1], 526, 818, 910);
    ctx.font = `500 62px ${sans}`;
    ctx.fillText(invitation[0], 526, 1050, 896);
    ctx.fillText(invitation[1], 526, 1128, 896);
    signature(ctx, serif, 526, 1310);
  }
  // Draw the code and its white quiet zone last, above all type and ornament.
  drawQr(ctx, url, layout);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  canvas.width = 0; // Release the print-sized backing store before compression.
  return printFiles(pixels);
}
