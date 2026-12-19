import { CountUp } from '@/components/motion/CountUp';
import { FloatingPoints } from '@/components/motion/FloatingPoints';
import { SpringRing } from '@/components/motion/SpringRing';
import { t } from '@/copy/id';
import type { ColorKey } from '@/lib/colors';
import type { CourseSummary } from '@/lib/grading';
import { formatNumber } from '@/lib/numbers';

/** Projected final score in the middle ring, points secured inside, best possible outside. */
export function GradeRing({
  summary,
  color,
  simulating,
}: {
  summary: CourseSummary;
  color: ColorKey;
  simulating: boolean;
}) {
  const n = formatNumber(summary.projected);
  return (
    <div
      role="img"
      aria-label={t.summary.ring(n, summary.projectedLetter)}
      className="relative justify-self-center"
    >
      <FloatingPoints value={summary.secured} />
      <SpringRing
        value={summary.projected}
        innerValue={summary.secured}
        ghostValue={summary.max}
        color={color}
        dashed={simulating}
      >
        <span className="grid justify-items-center leading-none">
          <span className="font-heading text-6xl">{summary.projectedLetter}</span>
          <span className="mt-1 font-heading text-lg tabular-nums">
            <CountUp value={summary.projected} />
          </span>
        </span>
      </SpringRing>
    </div>
  );
}
