import type { ImgHTMLAttributes } from "react";
import type { SearchState } from "@/app/start/actions";
export { businessQr as generateQrAction } from "@/lib/business-qr";
import { parseMapsUrl } from "@/lib/maps-url";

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
    "https://easy-reviews-places.ohong.workers.dev/autocomplete",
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
