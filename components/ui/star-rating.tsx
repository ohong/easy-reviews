"use client";

import { useState } from "react";

function Star({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill={active ? "#f6b638" : "var(--card)"}
      stroke={active ? "#be7812" : "#657967"}
      strokeWidth="1.2"
      strokeLinejoin="round"
    >
      <path d="M11.5 2a.56.56 0 0 1 1 0l3 6.2 6.8.9q.8.1.2.9l-4.9 4.8 1.1 6.7q.2 1-.8.5L12 18.8 6 22q-.9.5-.7-.6l1.1-6.6L1.5 10q-.7-.7.2-.9l6.8-.9Z" />
    </svg>
  );
}

const labels = [
  "Select a star to continue",
  "Terrible",
  "Disappointing",
  "Mixed",
  "Good",
  "Excellent",
];

export function StarRating({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="my-8">
      <div
        className="flex justify-center gap-[4px] sm:gap-3"
        role="group"
        aria-label="Rate your visit"
        onMouseLeave={() => setHover(0)}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            className="size-[clamp(44px,15vw,4rem)] shrink-0 rounded-lg p-1 transition-transform hover:scale-110"
            aria-pressed={value === n}
            aria-label={n + (n === 1 ? " star" : " stars") + ", " + labels[n]}
            onMouseEnter={() => setHover(n)}
            onFocus={() => setHover(n)}
            onBlur={() => setHover(0)}
            onClick={() => onChange(n)}
          >
            <Star active={n <= (hover || value)} />
          </button>
        ))}
      </div>
      <p className="mt-5 text-muted-foreground">{labels[hover || value]}</p>
    </div>
  );
}

export function StarDisplay({ value }: { value: number }) {
  return (
    <span
      role="img"
      className="inline-flex max-w-full gap-1 [&>svg]:size-6"
      aria-label={value + " out of 5 stars"}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} active={n <= value} />
      ))}
    </span>
  );
}
