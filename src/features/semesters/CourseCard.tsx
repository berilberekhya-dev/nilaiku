import { Link } from 'react-router';
import { CountUp } from '@/components/motion/CountUp';
import { Chip } from '@/components/ui/Chip';
import { t } from '@/copy/id';
import { tone, type ColorKey } from '@/lib/colors';
import type { CourseTree, GradingSettings } from '@/lib/grading';
import { formatNumber } from '@/lib/numbers';
import { courseStats } from '@/lib/stats';
import { TIER_COLOR } from '@/lib/tiers';

/** A course in a semester: emoji, name, projected letter and score, points secured, target tier. */
export function CourseCard({
  course,
  settings,
}: {
  course: CourseTree;
  settings: GradingSettings;
}) {
  const { summary, target } = courseStats(course, settings);
  const started = summary.status !== 'empty';
  return (
    <Link
      to={`/nilai/${course.semesterId}/${course.id}`}
      style={tone(course.color as ColorKey)}
      className="sticker grid h-full content-start gap-3 rounded-card bg-card p-5 transition-transform hover:-translate-y-0.5"
    >
      <span className="flex items-center gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl border-2 border-line bg-(--c) text-3xl">
          {course.emoji}
        </span>
        <span className="grid min-w-0 gap-1">
          <span className="truncate font-heading text-xl">{course.name}</span>
          <span className="text-muted">{t.courses.sks(course.sks)}</span>
        </span>
        {started && (
          <Chip color="mint" className="ml-auto font-heading text-lg">
            {summary.projectedLetter}
          </Chip>
        )}
      </span>
      {started && (
        <>
          <span className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              {t.summary.prediction}{' '}
              <b className="tabular-nums">
                <CountUp value={summary.projected} />
              </b>
            </span>
            {target && (
              <Chip color={TIER_COLOR[target.tier]}>
                {target.letter} {t.summary.tierShort[target.tier]}
              </Chip>
            )}
          </span>
          <span
            role="img"
            aria-label={`${t.gpa.securedBar} ${formatNumber(summary.secured)}`}
            className="h-3 overflow-hidden rounded-full border-2 border-line bg-card"
          >
            <span
              className="block h-full bg-(--c)"
              style={{ width: `${Math.min(100, summary.secured)}%` }}
            />
          </span>
        </>
      )}
    </Link>
  );
}
