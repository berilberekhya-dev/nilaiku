import { CountUp } from '@/components/motion/CountUp';
import { cx } from '@/lib/cx';
import { formatGpa } from '@/lib/numbers';

/** A labelled IPS or IPK number. The label names the group so tests and screen readers find it. */
export function GpaStat({
  label,
  value,
  big = false,
}: {
  label: string;
  value: number | null;
  big?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="grid">
      <span className="text-sm text-muted">{label}</span>
      <span className={cx('font-heading tabular-nums', big ? 'text-5xl' : 'text-3xl')}>
        {value === null ? formatGpa(null) : <CountUp value={value} format={formatGpa} />}
      </span>
    </div>
  );
}
