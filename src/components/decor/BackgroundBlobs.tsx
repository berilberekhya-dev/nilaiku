function Cell({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 40 40" className={`absolute ${className}`}>
      <circle cx="20" cy="20" r="17" fill="none" stroke="var(--color-ink)" strokeWidth="2.5" />
      <circle cx="23" cy="18" r="6" fill="var(--color-ink)" />
    </svg>
  );
}

/** Slow floating blurred blobs and tiny cells behind the content, at 20% opacity. */
export function BackgroundBlobs() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-20">
      <div className="drift-a absolute -left-24 -top-24 size-96 rounded-full bg-grape blur-3xl" />
      <div className="drift-b absolute -right-20 top-1/4 size-80 rounded-full bg-mint blur-3xl" />
      <div className="drift-a absolute -bottom-24 left-1/4 size-96 rounded-full bg-bubblegum blur-3xl" />
      <div className="drift-b absolute -left-16 bottom-1/3 size-56 rounded-full bg-sunshine blur-3xl" />
      <Cell className="drift-b left-[12%] top-[18%] size-10" />
      <Cell className="drift-a right-[14%] top-[62%] size-8" />
      <Cell className="drift-b right-[30%] top-[10%] size-6" />
      <Cell className="drift-a bottom-[12%] left-[46%] size-12" />
    </div>
  );
}
