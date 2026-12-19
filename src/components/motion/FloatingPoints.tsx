import { useEffect, useRef, useState } from 'react';
import { formatNumber } from '@/lib/numbers';

/** A small "+2,5" bubble that floats up whenever the number it watches goes up. */
export function FloatingPoints({ value }: { value: number }) {
  const previous = useRef(value);
  const [bubble, setBubble] = useState<{ key: number; delta: number } | null>(null);
  useEffect(() => {
    const delta = value - previous.current;
    previous.current = value;
    if (delta < 0.005) return;
    const show = setTimeout(() => setBubble({ key: Date.now(), delta }), 0);
    const hide = setTimeout(() => setBubble(null), 1400);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [value]);
  if (!bubble) return null;
  return (
    <span
      key={bubble.key}
      aria-hidden
      className="float-up pointer-events-none absolute left-1/2 top-1/4 -translate-x-1/2 rounded-full border-2 border-line bg-sunshine px-3 py-0.5 font-heading text-sm font-bold text-ink"
    >
      +{formatNumber(bubble.delta)}
    </span>
  );
}
