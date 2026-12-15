"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BusinessSearch } from "@/app/start/_components/business-search";
import type { PlaceSuggestion } from "@/lib/places";
import {
  generateQrAction,
  generateSignAction,
  type QrResult,
  type SignResult,
} from "../actions";

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "business"
  );
}

export function BusinessQrStudio({ signsEnabled }: { signsEnabled: boolean }) {
  const [picked, setPicked] = useState<PlaceSuggestion | null>(null);
  const [qr, setQr] = useState<QrResult | null>(null);
  const [pending, startTransition] = useTransition();
  const [copied, setCopied] = useState(false);
  const [sign, setSign] = useState<SignResult | null>(null);
  const [signPending, startSignTransition] = useTransition();

  function pick(s: PlaceSuggestion) {
    setPicked(s);
    setQr(null);
    setSign(null);
    setCopied(false);
    startTransition(async () => {
      setQr(await generateQrAction(s.placeId));
    });
  }

  function reset() {
    setPicked(null);
    setQr(null);
    setSign(null);
    setCopied(false);
  }

  function makeSign() {
    if (!picked) return;
    startSignTransition(async () => {
      const res = await generateSignAction(picked.mainText);
      setSign(res);
      if (res.ok) toast.success("Here's a sign concept for you.");
      else toast.error(res.error);
    });
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied.");
    } catch {
      toast.error("Couldn't copy — select the link and copy it.");
    }
  }

  if (!picked) {
    return (
      <div className="flex flex-col gap-3">
        <BusinessSearch onPick={pick} />
        <p className="px-1 text-xs text-muted-foreground">
          Pick your business to get a printable QR code and a shareable link.
        </p>
      </div>
    );
  }

  const slug = slugify(picked.mainText || "business");

  return (
    <div className="flex flex-col gap-5">
      {/* Picked business header row */}
      <div className="flex items-start justify-between gap-3 rounded-2xl bg-card px-4 py-3.5 shadow-soft ring-1 ring-border/70">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-sage-tint text-sage-deep">
            <MapPin className="size-4" />
          </span>
          <div className="flex flex-col">
            <span className="font-medium text-foreground">{picked.mainText}</span>
            {picked.secondaryText && (
              <span className="text-sm text-muted-foreground">
                {picked.secondaryText}
              </span>
            )}
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={reset}>
          <ArrowLeft />
          Pick another
        </Button>
      </div>

      {/* Loading state */}
      {pending && (
        <div className="flex items-center justify-center gap-2 rounded-2xl bg-card py-16 shadow-soft ring-1 ring-border/70">
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Generating your QR code…</span>
        </div>
      )}

      {/* Error state */}
      {!pending && qr && !qr.ok && (
        <p className="text-sm text-destructive" role="alert">
          {qr.error}
        </p>
      )}

      {/* QR result */}
      {!pending && qr && qr.ok && (
        <>
          <div className="rounded-2xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Keep review requests fair</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Offer this path regardless of the sentiment you expect.</li>
              <li>Do not offer incentives or rewards.</li>
              <li>Do not pressure customers while they are on the premises.</li>
              <li>
                Do not require a rating or review, or ask for specific wording.
              </li>
            </ul>
            <Link
              href="https://support.google.com/business/answer/7400114"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              Read Google&apos;s review policy
              <ExternalLink className="size-3.5" />
            </Link>
          </div>

          <Card className="items-center gap-5 p-6">
            {/* PNG data URL — fixed intrinsic size; unoptimized (data URI). */}
            <Image
              src={qr.png}
              alt={`QR code linking to the review page for ${picked.mainText}`}
              width={240}
              height={240}
              unoptimized
              className="size-60 rounded-xl bg-white p-3 ring-1 ring-foreground/10 shadow-soft"
            />

            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                nativeButton={false}
                render={
                  <a href={qr.png} download={`easy-reviews-${slug}-qr.png`} />
                }
              >
                <Download />
                PNG
              </Button>
              <Button
                variant="outline"
                nativeButton={false}
                render={
                  <a
                    href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr.svg)}`}
                    download={`easy-reviews-${slug}-qr.svg`}
                  />
                }
              >
                <Download />
                SVG
              </Button>
            </div>

            <p className="max-w-sm text-center text-xs text-muted-foreground text-pretty">
              Print it on your receipt, counter, or table. Scanning opens a
              60-second review for {picked.mainText}.
            </p>
          </Card>

          {/* Shareable link row */}
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-foreground">Shareable link</span>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-xl border border-border bg-muted/50 px-3.5 py-2.5 text-sm text-foreground/80">
                {qr.url}
              </code>
              <Button
                variant="outline"
                size="icon"
                aria-label="Copy link"
                onClick={() => copyLink(qr.url)}
              >
                {copied ? <Check /> : <Copy />}
              </Button>
            </div>
            <div className="mt-0.5">
              <Button
                variant="link"
                size="sm"
                className="px-0"
                nativeButton={false}
                render={
                  <Link href={qr.url} target="_blank" rel="noopener noreferrer" />
                }
              >
                Preview the review page
                <ExternalLink className="opacity-70" />
              </Button>
            </div>
          </div>

          {/* Counter-sign concept generator (fal.ai) */}
          {signsEnabled && (
            <div className="flex flex-col gap-3 border-t border-border/70 pt-5">
              {signPending ? (
                <div className="flex items-center justify-center gap-2 rounded-2xl bg-card py-16 shadow-soft ring-1 ring-border/70">
                  <Loader2 className="size-4 animate-spin text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    Designing your sign… (~15s)
                  </span>
                </div>
              ) : sign && sign.ok ? (
                <Card className="items-center gap-4 p-6">
                  <Image
                    src={sign.png}
                    alt={`Counter-sign concept for ${picked.mainText}`}
                    width={384}
                    height={512}
                    unoptimized
                    className="w-full max-w-xs rounded-xl ring-1 ring-foreground/10 shadow-soft"
                  />
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                      variant="sage"
                      nativeButton={false}
                      render={
                        <a
                          href={sign.png}
                          download={`easy-reviews-${slug}-sign.png`}
                        />
                      }
                    >
                      <Download />
                      Download PNG
                    </Button>
                    <Button variant="ghost" onClick={makeSign}>
                      <RefreshCw />
                      Regenerate
                    </Button>
                  </div>
                  <p className="max-w-sm text-center text-xs text-muted-foreground text-pretty">
                    A design concept to inspire your counter sign. The QR here is
                    decorative — print the real one above so customers can scan it.
                  </p>
                </Card>
              ) : (
                <div className="flex flex-col items-center gap-2 text-center">
                  <Button variant="sage" onClick={makeSign}>
                    <Sparkles />
                    Get a sign
                  </Button>
                  <p className="max-w-sm text-xs text-muted-foreground text-pretty">
                    See what a cute counter sign could look like for{" "}
                    {picked.mainText} — designed in seconds.
                  </p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
