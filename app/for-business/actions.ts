"use server";

import { z } from "zod";
import { businessQr } from "@/lib/business-qr";

const name = z.string().trim().min(1).max(200);
const placeId = z.string().regex(/^[A-Za-z0-9_-]{1,300}$/);
const destination = z.union([
  z.object({ placeId, name: name.optional() }),
  z.object({ name, placeId: z.never().optional() }),
]);

export type QrResult =
  | { ok: true; url: string; png: string; svg: string }
  | { ok: false; error: string };

export async function generateQrAction(input: z.input<typeof destination>): Promise<QrResult> {
  const parsed = destination.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Select a business from search or enter a valid business name." };

  try {
    return await businessQr(parsed.data);
  } catch {
    return { ok: false, error: "Couldn’t create the QR code." };
  }
}
