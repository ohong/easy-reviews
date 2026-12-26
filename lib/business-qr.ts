import QRCode from "qrcode";
import { publicOrigin } from "./public-origin";

type Destination = { name: string; placeId?: string } | { placeId: string; name?: string };

export const qrSize = { preview: 224, download: 640 } as const;
const options = { margin: 4, errorCorrectionLevel: "M" } as const;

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
