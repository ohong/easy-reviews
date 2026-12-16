const paths = {
  help: "M9.09 9a3 3 0 1 1 4.3 2.7c-.9.47-1.39 1-1.39 2.05M12 17h.008M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  arrow: "M4.5 12h15m-6.75-6.75L19.5 12l-6.75 6.75",
  external: "M5 19 19 5M5 5h14v14",
  search: "M21 21l-5.2-5.2m1.45-5.675a7.125 7.125 0 1 1-14.25 0 7.125 7.125 0 0 1 14.25 0Z",
  pin: "M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM19.5 10.5c0 7.14-7.5 11.25-7.5 11.25S4.5 17.64 4.5 10.5a7.5 7.5 0 1 1 15 0Z",
  check: "M4.5 12.75l6 6 9-13.5",
  close: "M6 18 18 6M6 6l12 12",
  store:
    "M3 10v11h18V10M2 8l2-5h16l2 5v1a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0ZM7 9l1-6m4 6V3m5 6-1-6M9 21v-6h6v6",
  copy: "M15 7.5V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2.5M10 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z",
  retry: "M3 12a9 9 0 1 1 2.6 6.4M3 5v7h7",
  download: "M12 3v12m-5-5 5 5 5-5M3 16v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3",
};

export function Icon({
  name,
  className = "size-5",
}: {
  name: keyof typeof paths;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
