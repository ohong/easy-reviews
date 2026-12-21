import QRCode from "qrcode";
import { publicOrigin } from "./public-origin";

type Destination = { name: string; placeId?: string } | { placeId: string; name?: string };

export async function businessQr({ name, placeId }: Destination) {
  // Printed codes must stay valid when created on a preview or alternate host.
  const url = new URL(name ? "/review/manual" : "/review", publicOrigin);
  if (name) url.searchParams.set("name", name);
  if (placeId) url.searchParams.set("placeId", placeId);

  const opts = { margin: 4, width: 640, errorCorrectionLevel: "M" } as const;
  const [png, svg] = await Promise.all([
    QRCode.toDataURL(url.href, opts),
    QRCode.toString(url.href, { ...opts, type: "svg" }),
  ]);
  return { ok: true as const, url: url.href, png, svg };
}
