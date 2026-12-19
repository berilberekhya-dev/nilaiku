import { Slider as Primitive } from 'radix-ui';
import { cx } from '@/lib/cx';

/** A sticker-style slider. The thumb carries the accessible name. */
export function Slider({
  value,
  onChange,
  onCommit,
  max,
  step = 0.5,
  label,
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  /** Called once when the thumb is released (or a key press ends). */
  onCommit?: (v: number) => void;
  max: number;
  step?: number;
  label: string;
  className?: string;
}) {
  return (
    <Primitive.Root
      value={[value]}
      onValueChange={([v]) => onChange(v!)}
      onValueCommit={([v]) => onCommit?.(v!)}
      min={0}
      max={max}
      step={step}
      className={cx('relative flex h-8 w-full touch-none select-none items-center', className)}
    >
      <Primitive.Track className="relative h-3 grow rounded-full border-2 border-line bg-card">
        <Primitive.Range className="absolute h-full rounded-full bg-sunshine" />
      </Primitive.Track>
      <Primitive.Thumb
        aria-label={label}
        className="block size-6 rounded-full border-2 border-line bg-grape shadow-[2px_2px_0_0_var(--color-line)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-line"
      />
    </Primitive.Root>
  );
}
