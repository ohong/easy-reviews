import Image from "next/image";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { counterSign, invitation, layouts, type Layout } from "@/lib/counter-sign";
import { dpi } from "@/lib/print-files";

type SignProps = { name: string; url: string; slug: string };

export function CounterSign(props: SignProps) {
  const [layout, setLayout] = useState<Layout>("portrait");

  return (
    <section className="counter-sign print:hidden" aria-label="Counter sign">
      <h2 className="text-xl font-semibold tracking-tight">Counter sign</h2>
      <div
        role="group"
        aria-label="Sign layout"
        className="mx-auto mt-3 grid max-w-72 grid-cols-2 gap-2"
      >
        {(["portrait", "landscape"] as const).map((key) => (
          <button
            key={key}
            className="choice justify-center"
            aria-pressed={key === layout}
            onClick={() => setLayout(key)}
          >
            {key === layout && <Icon name="check" className="size-4" />}
            {layouts[key].label}
          </button>
        ))}
      </div>
      <SignDownload key={layout + props.url} {...props} layout={layout} />
    </section>
  );
}

function SignDownload({ name, url, slug, layout }: SignProps & { layout: Layout }) {
  const [files, setFiles] = useState<{ pdf: string; png: string } | null>();
  const [attempt, setAttempt] = useState(0);
  const { label, width, height, headline } = layouts[layout];
  const filename = `easy-reviews-${slug}-sign-${width}x${height}`;

  useEffect(() => {
    let cancelled = false;
    let urls: { pdf: string; png: string } | undefined;
    counterSign(name, url, layout)
      .then(({ pdf, png }) => {
        if (cancelled) return;
        urls = { pdf: URL.createObjectURL(pdf), png: URL.createObjectURL(png) };
        setFiles(urls);
      })
      .catch(() => {
        if (!cancelled) setFiles(null);
      });
    return () => {
      cancelled = true;
      if (urls) {
        URL.revokeObjectURL(urls.pdf);
        URL.revokeObjectURL(urls.png);
      }
    };
  }, [name, url, layout, attempt]);

  if (files === null)
    return (
      <p role="alert" className="mt-6">
        We couldn’t prepare this sign. You can still use the QR code.{" "}
        <button
          className="quiet min-w-11"
          onClick={() => {
            setFiles(undefined);
            setAttempt(attempt + 1);
          }}
        >
          Retry
        </button>
      </p>
    );

  return (
    <>
      <div className={`sign-preview ${layout}`}>
        {files ? (
          <Image
            src={files.png}
            alt={`${label} counter sign for ${name}. ${headline.join(" ")} ${invitation.join(" ")}`}
            width={width * dpi}
            height={height * dpi}
            unoptimized
            className="max-h-full w-auto rounded border border-border shadow-lift"
          />
        ) : (
          <p role="status">Preparing your sign…</p>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        {width} × {height} in · {dpi} dpi · Print at actual size
      </p>
      {files && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6">
          <a className="primary-action" href={files.pdf} download={filename + ".pdf"}>
            <Icon name="download" />
            Download PDF
          </a>
          <a className="quiet" href={files.png} download={filename + ".png"}>
            Download PNG
          </a>
        </div>
      )}
    </>
  );
}
