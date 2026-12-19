import { Chip } from '@/components/ui/Chip';
import { t } from '@/copy/id';
import { tone } from '@/lib/colors';
import { KIND_COLOR } from '@/lib/kinds';
import { formatNumber } from '@/lib/numbers';
import type { CourseSummary, CourseTree } from '@/lib/grading';

/** One stacked bar: each component in its color, graded parts solid, open parts striped. */
export function WeightBar({ course, summary }: { course: CourseTree; summary: CourseSummary }) {
  const total = summary.weightTotal;
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-heading text-lg">{t.grades.weightBar}</h2>
        <Chip color={summary.weightWarning ? 'sunshine' : 'mint'}>
          {t.grades.total(formatNumber(total))}
        </Chip>
      </div>

      <div
        role="img"
        aria-label={course.components.map((c) => `${c.name} ${formatNumber(c.weight)}%`).join(', ')}
        className="flex h-9 overflow-hidden rounded-full border-2 border-line bg-card"
      >
        {course.components.map((c) => {
          const stat = summary.components.find((s) => s.componentId === c.id)!;
          const open = stat.gradedWeight + stat.remainingWeight;
          const graded = open > 0 ? (stat.gradedWeight / open) * 100 : 0;
          return (
            <div
              key={c.id}
              title={`${c.name} ${formatNumber(c.weight)}%`}
              style={{
                ...tone(KIND_COLOR[c.kind]),
                width: `${total > 0 ? (c.weight / total) * 100 : 0}%`,
              }}
              className="flex border-r-2 border-line last:border-r-0"
            >
              <div className="bg-(--c)" style={{ width: `${graded}%` }} />
              <div className="flex-1 bg-[repeating-linear-gradient(135deg,var(--c)_0_5px,transparent_5px_10px)] opacity-70" />
            </div>
          );
        })}
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {course.components.map((c) => (
          <li key={c.id} style={tone(KIND_COLOR[c.kind])} className="flex items-center gap-1.5">
            <span className="size-3 rounded-full border-2 border-line bg-(--c)" aria-hidden />
            {c.name} {formatNumber(c.weight)}%
          </li>
        ))}
      </ul>

      {summary.weightWarning && (
        <p role="status" className="rounded-2xl bg-sunshine/40 px-4 py-2">
          <strong>{t.grades.totalWarning}</strong> {t.grades.totalHint}
        </p>
      )}
    </div>
  );
}
