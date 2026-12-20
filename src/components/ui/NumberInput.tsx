import { useRef, useState } from 'react';
import { t } from '@/copy/id';
import { cx } from '@/lib/cx';
import { formatNumber, parseDecimal } from '@/lib/numbers';
import { errorClass } from './Field';

interface Props {
  value: number | null;
  onCommit: (value: number | null) => void;
  'aria-label': string;
  min?: number;
  max?: number;
  /** An empty field commits null (for example to clear a score). */
  allowEmpty?: boolean;
  /** Text after the number, like "/ 100". */
  suffix?: string;
  /**
   * Hand every valid value to onCommit while typing. For a field that sits next to a Save button:
   * tapping a button on an iPhone does not leave the field, so nothing would be committed.
   */
  live?: boolean;
  className?: string;
}

function shake(el: HTMLElement | null) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const x = (px: number) => ({ transform: `translateX(${px}px)` });
  el.animate([x(0), x(-6), x(6), x(-4), x(0)], { duration: 300 });
}

/**
 * Number field that accepts "85,5" or "85.5", shows a decimal comma, and commits on blur or
 * Enter. A bad value shakes gently, stays on screen and is not saved. Escape goes back.
 */
export function NumberInput({
  value,
  onCommit,
  min = 0,
  max,
  allowEmpty = true,
  suffix,
  live = false,
  className,
  'aria-label': ariaLabel,
}: Props) {
  const [draft, setDraft] = useState<string | null>(null); // null: not editing
  // Mirrors `draft` so a second commit in the same event (Enter, then blur) sees it is done.
  const pending = useRef<string | null>(null);
  const [error, setError] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const shown = draft ?? (value === null ? '' : formatNumber(value));

  const inRange = (v: number | null) =>
    v === null ? allowEmpty : v >= min && (max === undefined || v <= max);

  function commit(): boolean {
    if (pending.current === null) return true;
    const parsed = parseDecimal(pending.current);
    if (!parsed.ok || !inRange(parsed.value)) {
      setError(true);
      shake(box.current);
      return false;
    }
    pending.current = null;
    setDraft(null);
    setError(false);
    if (parsed.value !== value) onCommit(parsed.value);
    return true;
  }

  return (
    <span className={cx('grid grid-cols-[minmax(0,1fr)] gap-1', className)}>
      <span
        ref={box}
        className={cx(
          'flex items-center gap-1 rounded-2xl border-2 bg-card px-3 py-1.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-line',
          error ? 'border-coral' : 'border-line',
        )}
      >
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          aria-label={ariaLabel}
          aria-invalid={error}
          value={shown}
          onChange={(e) => {
            pending.current = e.target.value;
            setDraft(e.target.value);
            if (live) {
              const parsed = parseDecimal(e.target.value);
              if (parsed.ok && inRange(parsed.value) && parsed.value !== value)
                onCommit(parsed.value);
            }
          }}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && commit()) e.currentTarget.blur();
            if (e.key === 'Escape') {
              pending.current = null;
              setDraft(null);
              setError(false);
            }
          }}
          className="w-0 min-w-0 flex-1 bg-transparent text-right font-bold tabular-nums text-fg outline-none"
        />
        {suffix && <span className="text-sm text-muted tabular-nums">{suffix}</span>}
      </span>
      {error && (
        <span role="alert" className={cx(errorClass, 'text-xs')}>
          {t.errors.number(min, max)}
        </span>
      )}
    </span>
  );
}
