import QRCode from "qrcode";
import { publicOrigin } from "./public-origin";

type Destination = { name: string; placeId?: string } | { placeId: string; name?: string };

export const qrSize = { preview: 224, download: 640 } as const;
const options = { margin: 4, errorCorrectionLevel: "M" } as const;

/** Share 56 code points between name and street, keeping sign filenames within 251 UTF-8 bytes. */
export function qrFileSlug(name: string, address: string | null) {
  const part = (text: string, limit: number) =>
    Array.from(text.normalize().toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, "-"))
      .slice(0, limit)
      .join("")
      .replace(/^-|-$/g, "");
  const [first, next] = (address ?? "").split(/[,，،]/, 2);
  const street = next && /^\p{Nd}+$/u.test(first.trim()) ? `${first} ${next}` : first;
  const full = part(street.trim(), Infinity);
  const reserved = Math.min(24, Array.from(full).length);
  const business = part(name, Math.min(40, 56 - reserved)) || "business";
  const limit = 56 - Array.from(business).length;
  let branch = part(full, limit);
  // Keep a final qualifier such as North or South when the street is too long.
  const suffix = full.slice(full.lastIndexOf("-") + 1);
  const room = limit - Array.from(suffix).length - 1;
  if (branch !== full && room >= 4) branch = `${part(full, room)}-${suffix}`;
  return branch ? `${business}-${branch}` : business;
}

/** Whole-pixel modules keep the printed code sharp at the selected paper size. */
export function printQrGrid(url: string, size: number) {
  const { modules } = QRCode.create(url, options);
  const step = Math.floor(size / (modules.size + 2 * options.margin));
  const inset = Math.floor((size - step * modules.size) / 2);
  return { modules, step, inset };
}

export async function businessQr({ name, placeId }: Destination) {
  // Printed codes must stay valid when created on a preview or alternate host.
  const url = new URL(name ? "/review/manual" : "/review", publicOrigin);
  if (name) url.searchParams.set("name", name);
  if (placeId) url.searchParams.set("placeId", placeId);

  const opts = { ...options, width: qrSize.download };
  const [png, svg] = await Promise.all([
    QRCode.toDataURL(url.href, opts),
    QRCode.toString(url.href, { ...opts, type: "svg" }),
  ]);
  return { ok: true as const, url: url.href, png, svg };
}
