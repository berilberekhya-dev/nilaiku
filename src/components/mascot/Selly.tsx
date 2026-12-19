/** Selly the cell. A static face for now; moods and animation arrive with the playful layer. */
export function Selly({ size = 96, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label="Selly"
      className={className}
    >
      <path
        d="M50 8c22 0 40 14 40 36 0 24-17 48-40 48S10 68 10 44C10 22 28 8 50 8z"
        fill="var(--color-mint)"
        stroke="var(--color-ink)"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <circle cx="37" cy="42" r="4.5" fill="var(--color-ink)" />
      <circle cx="63" cy="42" r="4.5" fill="var(--color-ink)" />
      <circle cx="38.5" cy="40.5" r="1.4" fill="#fff" />
      <circle cx="64.5" cy="40.5" r="1.4" fill="#fff" />
      <ellipse cx="28" cy="55" rx="6" ry="4" fill="var(--color-bubblegum)" />
      <ellipse cx="72" cy="55" rx="6" ry="4" fill="var(--color-bubblegum)" />
      <path
        d="M43 55c3 5 11 5 14 0"
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* the nucleus, a little heart */}
      <path
        d="M50 82c-8-5-12-9-12-13 0-3 2-5 5-5 3 0 5 2 7 4 2-2 4-4 7-4 3 0 5 2 5 5 0 4-4 8-12 13z"
        fill="var(--color-bubblegum)"
        stroke="var(--color-ink)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
