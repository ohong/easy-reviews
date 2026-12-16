"use client";

import { useEffect, useState } from "react";
import { Walker, Cyclist, useStreetMotion } from "./characters";
import styles from "./street.module.css";

const scene = [
  { spot: "cafe", label: "Say hello at the café", lines: ["Bonjour!", "Coffee?"] },
  { spot: "dog", label: "Greet the dog", lines: ["Woof!", "Arf arf!"] },
  { spot: "bike", label: "Ring the bicycle bell", lines: ["Ding ding!", "Ding!"] },
  { spot: "flowers", label: "Visit the florist", lines: ["Tulips?", "For you!"] },
];

export function Street() {
  const [paused, setPaused] = useState(false);
  const street = useStreetMotion(paused);
  const [reply, setReply] = useState<{
    spot: string;
    text: string;
    activated: boolean;
  } | null>(null);

  useEffect(() => {
    if (!reply?.activated) return;
    const timer = setTimeout(() => setReply(null), 2400);
    return () => clearTimeout(timer);
  }, [reply]);

  return (
    <div
      ref={street}
      data-paused={paused}
      className={styles.street}
      role="group"
      aria-label="Explore the neighborhood"
    >
      {scene.map(({ spot, label, lines }) => {
        const speaking = reply?.spot === spot;
        const greet = () => setReply({ spot, text: lines[0], activated: false });
        const dismiss = () => setReply((current) => (current?.spot === spot ? null : current));
        return (
          <button
            type="button"
            key={spot}
            className={`${styles.spot} ${styles[spot]}`}
            aria-label={label}
            data-actor={spot}
            data-speaking={speaking}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") greet();
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") dismiss();
            }}
            onFocus={(e) => {
              if (e.currentTarget.matches(":focus-visible")) greet();
            }}
            onClick={() =>
              setReply({
                spot,
                text: speaking && reply.text === lines[0] ? lines[1] : lines[0],
                activated: true,
              })
            }
            onBlur={dismiss}
            onKeyDown={(e) => {
              if (e.key === "Escape") dismiss();
            }}
          >
            {spot === "dog" && <Walker />}
            {spot === "bike" && <Cyclist />}
            <span aria-hidden="true" className={styles.bubble}>
              {speaking ? reply.text : lines[0]}
            </span>
            {speaking && reply.activated && (
              <svg key={reply.text} className={styles.burst} viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M12 21C10 18 1 13 1 7.5 1 1 9 0 12 6 15 0 23 1 23 7.5 23 13 14 18 12 21Z"
                  fill="#e95129"
                  stroke="#542815"
                  strokeWidth="1.25"
                />
              </svg>
            )}
          </button>
        );
      })}
      <button
        type="button"
        className={styles.pause}
        aria-label={paused ? "Play street animation" : "Pause street animation"}
        onClick={() => setPaused(!paused)}
      >
        <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
          <path d={paused ? "M4 1L15 8L4 15Z" : "M3 2H7V14H3ZM10 2H14V14H10Z"} />
        </svg>
      </button>
      <span className="sr-only" role="status">
        {reply?.activated && reply.text}
      </span>
      <svg className={styles.butterfly} viewBox="0 0 30 24" aria-hidden="true">
        <g stroke="#493119" strokeWidth="1.4" strokeLinejoin="round">
          <path d="M14 15C3 17 0 4 3 3c4-2 11 4 11 12Z" fill="#f39b20" />
          <path d="M14 15C0 10 6 29 14 15Z" fill="#ee6626" />
          <path d="M15 17Q14 8 19 5m-4 7q-1-5-4-7" fill="none" />
          <path d="M15 15C16 5 26-1 28 3c2 5-3 13-13 12Z" fill="#ffb427" />
          <path d="M15 15C28 9 26 28 15 15Z" fill="#f57225" />
        </g>
      </svg>
    </div>
  );
}
