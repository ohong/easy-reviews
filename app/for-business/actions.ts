"use server";

import { z } from "zod";
import { businessQr } from "@/lib/business-qr";
import { features } from "@/lib/env";
import { generateSign } from "@/lib/services/signs";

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

/**
 * Generate a counter-sign concept preview via fal.ai (nano-banana-2). A design
 * mockup — the QR shown is decorative; the real scannable QR comes from
 * `generateQrAction`. Returns a PNG data URL on success.
 */

const businessNameSchema = z.string().trim().min(1).max(200);

export type SignResult = { ok: true; png: string } | { ok: false; error: string };

const idempotencyKeySchema = z.string().trim().min(1).max(128).optional();

export async function generateSignAction(
  businessName: string,
  idempotencyKey?: string,
): Promise<SignResult> {
  if (!features.imageGeneration) {
    return {
      ok: false,
      error: "Sign generation isn't configured yet — the server is missing its fal.ai key.",
    };
  }

  const parsed = businessNameSchema.safeParse(businessName);
  if (!parsed.success)
    return { ok: false, error: "Enter a business name up to 200 characters." };
  const parsedKey = idempotencyKeySchema.safeParse(idempotencyKey);
  if (!parsedKey.success) return { ok: false, error: "Invalid request key." };

  try {
    const { png } = await generateSign({
      businessName: parsed.data,
      idempotencyKey: parsedKey.data,
    });
    return { ok: true, png };
  } catch {
    return { ok: false, error: "Couldn’t generate the mockup. Try again." };
  }
}
