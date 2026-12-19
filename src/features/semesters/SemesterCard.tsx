import { Link } from 'react-router';
import { Chip } from '@/components/ui/Chip';
import { t } from '@/copy/id';
import {
  courseGrade,
  type GpaResult,
  type GradingSettings,
  type SemesterTree,
} from '@/lib/grading';
import { formatGpa } from '@/lib/numbers';

export function SemesterCard({
  semester,
  gpa,
  settings,
}: {
  semester: SemesterTree;
  gpa: GpaResult;
  settings: GradingSettings;
}) {
  return (
    <Link
      to={`/nilai/${semester.id}`}
      className="sticker grid h-full gap-2 rounded-card bg-card p-5 transition-transform hover:-translate-y-0.5"
    >
      <span className="font-heading text-xl">{semester.name}</span>
      <span className="text-muted">
        {t.semesters.counts(
          semester.courses.length,
          semester.courses.reduce((sum, c) => sum + c.sks, 0),
        )}
      </span>
      {semester.courses.length > 0 && (
        <>
          <span className="font-bold tabular-nums">
            {t.gpa.card(formatGpa(gpa.actual.value), formatGpa(gpa.projected.value))}
          </span>
          <span className="flex flex-wrap gap-1.5" aria-hidden>
            {semester.courses.map((c) => (
              <Chip key={c.id}>{courseGrade(c, settings).letter}</Chip>
            ))}
          </span>
        </>
      )}
      {(semester.academicYear || semester.term) && (
        <span className="flex flex-wrap gap-2">
          {semester.academicYear && <Chip color="sky">{semester.academicYear}</Chip>}
          {semester.term && <Chip>{t.semesters.terms[semester.term]}</Chip>}
        </span>
      )}
    </Link>
  );
}
