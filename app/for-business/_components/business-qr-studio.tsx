"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { BusinessSearch } from "@/app/start/_components/business-search";
import type { PlaceChoice } from "@/app/actions";
import { qrSize } from "@/lib/business-qr";
import { generateQrAction, type QrResult } from "../actions";
import { CounterSign } from "./counter-sign";

export function BusinessQrStudio({ lookupEnabled }: { lookupEnabled: boolean }) {
  const [picked, setPicked] = useState<PlaceChoice>();
  const [qr, setQr] = useState<QrResult>();
  const [pending, startTransition] = useTransition();
  const [copy, setCopy] = useState<{ place: PlaceChoice; status: keyof typeof copyLabels }>();
  // A clipboard write can finish after the merchant has selected another branch.
  const copyStatus = copy && copy.place === picked ? copy.status : "idle";

  function pick(place: PlaceChoice) {
    setPicked(place);
    setQr(undefined);
    startTransition(async () => {
      try {
        setQr(
          await generateQrAction(
            place.placeId
              ? { placeId: place.placeId, name: place.mainText }
              : { name: place.mainText },
          ),
        );
      } catch {
        setQr({ ok: false, error: "Couldn’t create the QR code. Try again." });
      }
    });
  }

  if (!picked)
    return (
      <>
        <h1 className="question">
          Get a review <em>QR code</em>
        </h1>
        <p className="mx-auto mt-4 mb-8 max-w-sm text-muted-foreground">
          Enter your business name and city to get a counter sign, QR code and review link.
        </p>
        <BusinessSearch lookupEnabled={lookupEnabled} onPick={pick} />
      </>
    );

  const name = picked.mainText;
  const slug = Array.from(name.normalize().toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, "-"))
    .slice(0, 40)
    .join("")
    .replace(/^-|-$/g, "") || "business";
  return (
    <div className="qr-studio">
      <div>
        <h1
          dir="auto"
          className={name.length > 40 ? "font-heading text-2xl font-medium text-balance" : "question"}
        >
          {name}
        </h1>
        {picked.secondaryText && <p className="mt-2 text-muted-foreground">{picked.secondaryText}</p>}
        {picked.placeId && picked.secondaryText && (
          <p className="maps-credit" translate="no">
            Google Maps
          </p>
        )}
        <button className="quiet" disabled={pending} onClick={() => setPicked(undefined)}>
          Change business
        </button>
        {pending && <p role="status">Creating your QR code…</p>}
        {qr && !qr.ok && (
          <p role="alert">
            {qr.error}{" "}
            <button className="quiet" onClick={() => pick(picked)}>
              Retry
            </button>
          </p>
        )}
        {qr?.ok && (
          <div className="mt-3 text-left print:hidden rounded-2xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Keep review requests fair</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Offer this path regardless of the sentiment you expect.</li>
              <li>Do not offer incentives or rewards.</li>
              <li>Do not pressure customers while they are on the premises.</li>
              <li>Do not require a rating or review, or ask for specific wording.</li>
            </ul>
            <a
              href="https://support.google.com/business/answer/7400114"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 -mb-2 inline-flex min-h-11 items-center font-medium text-primary hover:underline"
            >
              Read Google&apos;s review policy
            </a>
          </div>
        )}
      </div>
      {qr?.ok && (
        <>
          <CounterSign name={name} url={qr.url} slug={slug} />
          <div className="mt-6 min-w-0">
            <div className="flex flex-wrap items-center justify-center gap-3 print:block">
              <Image
                src={qr.png}
                alt={"Review QR code for " + name}
                width={qrSize.preview}
                height={qrSize.preview}
                unoptimized
                className="rounded-xl shadow-card print:mx-auto"
              />
              <p className="hidden print:block">Scan to review your visit</p>
              <div className="print:hidden">
                <h2 className="font-medium">QR code only</h2>
                <div className="flex items-center gap-3">
                  <a
                    href={qr.png}
                    download={`easy-reviews-${slug}.png`}
                    aria-label="Download QR code as PNG"
                    className="quiet min-w-11"
                  >
                    <Icon name="download" className="size-4" />
                    PNG
                  </a>
                  <a
                    href={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(qr.svg)}
                    download={`easy-reviews-${slug}.svg`}
                    aria-label="Download QR code as SVG"
                    className="quiet min-w-11"
                  >
                    SVG
                  </a>
                  <button
                    className="quiet min-w-11"
                    aria-label="Print QR code"
                    onClick={() => window.print()}
                  >
                    Print
                  </button>
                </div>
              </div>
            </div>
            <div className="mt-4 flex gap-3 print:hidden rounded-xl border bg-card px-4 py-1">
              <input
                readOnly
                aria-label="Review link"
                value={qr.url}
                onFocus={(e) => e.target.select()}
                className="min-w-0 flex-1 text-sm"
              />
              <button
                className="quiet"
                disabled={copy?.status === "pending"}
                onClick={async () => {
                  setCopy({ place: picked, status: "pending" });
                  try {
                    await navigator.clipboard.writeText(qr.url);
                    setCopy({ place: picked, status: "copied" });
                  } catch {
                    setCopy({ place: picked, status: "failed" });
                  }
                }}
              >
                <Icon name={copyStatus === "copied" ? "check" : "copy"} className="size-4" />
                {copyLabels[copyStatus]}
              </button>
            </div>
            <a className="quiet" href={qr.url} target="_blank" rel="noreferrer">
              Preview customer page <Icon name="external" className="size-4" />
            </a>
          </div>
        </>
      )}
    </div>
  );
}

const copyLabels = {
  idle: "Copy link",
  pending: "Copying…",
  copied: "Copied",
  failed: "Copy manually",
};
