"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { BusinessSearch } from "@/app/start/_components/business-search";
import type { PlaceChoice } from "@/app/actions";
import { generateQrAction, generateSignAction, type QrResult, type SignResult } from "../actions";

export function BusinessQrStudio({
  lookupEnabled,
  signsEnabled,
}: {
  lookupEnabled: boolean;
  signsEnabled: boolean;
}) {
  const [picked, setPicked] = useState<PlaceChoice>();
  const [qr, setQr] = useState<QrResult>();
  const [pending, startTransition] = useTransition();
  const [copy, setCopy] = useState("Copy link");
  const [sign, setSign] = useState<SignResult>();
  const [makingSign, startSign] = useTransition();

  function pick(place: PlaceChoice) {
    setPicked(place);
    setCopy("Copy link");
    setQr(undefined);
    setSign(undefined);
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
          Enter your business name and city to create a printable code and a link for customers.
        </p>
        <BusinessSearch lookupEnabled={lookupEnabled} onPick={pick} />
      </>
    );

  const name = picked.mainText;
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40);
  return (
    <div className="qr-studio">
      <h1 className="question">{name}</h1>
      {picked.secondaryText && <p className="mt-2 text-muted-foreground">{picked.secondaryText}</p>}
      {picked.placeId && picked.secondaryText && (
        <p className="maps-credit" translate="no">
          Google Maps
        </p>
      )}
      <button
        className="quiet"
        disabled={pending || makingSign}
        onClick={() => setPicked(undefined)}
      >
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
        <>
          <div className="my-4 text-left print:hidden rounded-2xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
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
              className="mt-3 inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              Read Google&apos;s review policy
            </a>
          </div>

          <Image
            src={qr.png}
            alt={"Review QR code for " + name}
            width={224}
            height={224}
            unoptimized
            className="mx-auto my-4 rounded-2xl shadow-card"
          />
          <p className="hidden print:block">Scan to review your visit</p>
          {new URL(qr.url).hostname === "localhost" && (
            <p className="mb-4 text-sm text-muted-foreground print:hidden">
              Local preview only. Set a public app URL before sharing or printing.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1">
            <a href={qr.png} download={`easy-reviews-${slug}.png`} className="primary-action">
              <Icon name="download" />
              Download PNG
            </a>
            <a
              href={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(qr.svg)}
              download={`easy-reviews-${slug}.svg`}
              className="quiet"
            >
              SVG
            </a>
            <button className="quiet" onClick={() => window.print()}>
              Print
            </button>
          </div>
          <div className="mt-6 flex gap-3 rounded-xl border bg-card px-4 py-1">
            <input
              readOnly
              aria-label="Review link"
              value={qr.url}
              onFocus={(e) => e.target.select()}
              className="min-w-0 flex-1 text-sm"
            />
            <button
              className="quiet"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(qr.url);
                  setCopy("Copied");
                } catch {
                  setCopy("Copy manually");
                }
              }}
            >
              <Icon name={copy === "Copied" ? "check" : "copy"} className="size-4" />
              {copy}
            </button>
          </div>
          <a className="quiet" href={qr.url} target="_blank" rel="noreferrer">
            Preview customer page <Icon name="external" className="size-4" />
          </a>
          {signsEnabled && (
            <details className="mt-4 border-t pt-4 text-sm">
              <summary className="cursor-pointer py-3 font-medium">
                Counter sign inspiration
              </summary>
              <p>Concept only. Use the QR code above for printing.</p>
              {sign?.ok && (
                <Image
                  src={sign.png}
                  alt="Counter sign concept"
                  width={300}
                  height={400}
                  unoptimized
                  className="mx-auto mt-4 rounded-xl"
                />
              )}
              {sign && !sign.ok && <p role="alert">{sign.error}</p>}
              <button
                className="quiet"
                disabled={makingSign}
                onClick={() =>
                  startSign(async () => {
                    try {
                      setSign(await generateSignAction(name));
                    } catch {
                      setSign({ ok: false, error: "Couldn’t create the concept. Try again." });
                    }
                  })
                }
              >
                {makingSign ? "Designing…" : sign?.ok ? "Try another design" : "Generate a concept"}
              </button>
              {sign?.ok && (
                <a className="quiet ml-4" href={sign.png} download={slug + "-concept.png"}>
                  Save concept
                </a>
              )}
            </details>
          )}
        </>
      )}
    </div>
  );
}
