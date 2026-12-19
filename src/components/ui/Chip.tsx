import type { HTMLAttributes } from 'react';
import { tone, type ColorKey } from '@/lib/colors';
import { cx } from '@/lib/cx';

/** A small round tag. With a color it is filled and always uses ink text. */
export function Chip({
  color,
  className,
  style,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { color?: ColorKey }) {
  return (
    <span
      style={color ? { ...tone(color), ...style } : style}
      className={cx(
        'inline-flex items-center gap-1 rounded-full border-2 border-line px-3 py-0.5 text-sm font-bold',
        color ? 'bg-(--c) text-ink' : 'bg-card text-fg',
        className,
      )}
      {...props}
    />
  );
}
