import { CountUp } from '@/components/motion/CountUp';
import { t } from '@/copy/id';
import type { CourseSummary } from '@/lib/grading';

export function StatChips({ summary }: { summary: CourseSummary }) {
  const chips: [string, number | null][] = [
    [t.summary.avg, summary.avg],
    [t.summary.secured, summary.secured],
    [t.summary.max, summary.max],
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {chips.map(([label, value]) => (
        <div
          key={label}
          role="group"
          aria-label={label}
          className="rounded-2xl border-2 border-line bg-card p-2 text-center"
        >
          <p className="text-xs text-muted">{label}</p>
          <p className="font-heading text-xl tabular-nums">
            {value === null ? t.summary.none : <CountUp value={value} />}
          </p>
        </div>
      ))}
    </div>
  );
}
