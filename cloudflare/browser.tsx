import type { ImgHTMLAttributes } from "react";
import type { SearchState } from "@/app/start/actions";
import QRCode from "qrcode";
import { parseMapsUrl } from "@/lib/maps-url";
import type { QrResult } from "@/app/for-business/actions";

export function Image({
  unoptimized,
  ...props
}: ImgHTMLAttributes<HTMLImageElement> & { unoptimized?: boolean }) {
  void unoptimized;
  // The static build serves a pre-sized logo and QR images created on the device.
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...props} alt={props.alt ?? ""} />;
}

export const usePathname = () => location.pathname.replace(/\/$/, "") || "/";
export const useRouter = () => ({ push: (url: string) => location.assign(url) });

export async function searchBusinessesAction(input: string): Promise<SearchState> {
  const response = await fetch(
    "https://easy-reviews-places.oscar-hong2015.workers.dev/autocomplete",
    {
      method: "POST",
      body: input,
      signal: AbortSignal.timeout(5500),
      credentials: "omit",
      referrerPolicy: "no-referrer",
    },
  );
  if (!response.ok) return { ok: false, error: "Search unavailable." };
  return response.json();
}

export async function resolveLink(input: string) {
  const { name, placeId, kind } = parseMapsUrl(input);
  if (kind !== "place" || !name || name.length > 200) {
    return { error: "Enter the business name and city, or paste a full Google Maps place link." };
  }
  const id = placeId && /^[\w-]{10,300}$/.test(placeId) ? placeId : null;
  return { place: { placeId: id, mainText: name, secondaryText: null } };
}

export async function generateQrAction(input: {
  placeId?: string;
  name?: string;
}): Promise<QrResult> {
  const url = new URL("/review/manual", location.origin);
  if (input.name) url.searchParams.set("name", input.name);
  if (input.placeId) url.searchParams.set("placeId", input.placeId);
  const opts = { margin: 4, width: 640, errorCorrectionLevel: "M" } as const;
  const [png, svg] = await Promise.all([
    QRCode.toDataURL(url.href, opts),
    QRCode.toString(url.href, { ...opts, type: "svg" }),
  ]);
  return { ok: true, url: url.href, png, svg };
}

// Provider-backed controls are disabled in the static build. Fail closed if that changes.
async function unavailable(): Promise<never> {
  throw new Error("This feature needs the server edition of Easy Reviews.");
}
export {
  unavailable as generateSignAction,
  unavailable as prepareInterviewAction,
  unavailable as generateReviewAction,
  unavailable as regenerateReviewAction,
  unavailable as saveFinalTextAction,
  unavailable as markHandoffAttemptedAction,
};
