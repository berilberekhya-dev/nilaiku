import { cheer } from '@/components/mascot/sellyStore';
import { Card } from '@/components/ui/Card';
import { BreathButton } from '@/features/play/BreathButton';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { t } from '@/copy/id';
import { updateCourse } from '@/db/repo';
import type { ColorKey } from '@/lib/colors';
import type { CourseSummary, CourseTree, RequiredScores, Suggestions } from '@/lib/grading';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/numbers';
import { useUi } from '@/store/ui';
import { FinalizeButton } from './FinalizeButton';
import { LinkedTasks } from './LinkedTasks';
import { GradeRing } from './GradeRing';
import { StatChips } from './StatChips';
import { SuggestionCard } from './SuggestionCard';
import { TargetPicker } from './TargetPicker';

interface Props {
  course: CourseTree;
  /** The real numbers (suggestions and targets always use these). */
  summary: CourseSummary;
  /** What the ring shows: the simulation while simulating, else the real numbers. */
  shown: CourseSummary;
  suggestions: Suggestions;
  required: RequiredScores | null;
  simulating: boolean;
  onToggleSimulation: () => void;
  onResetSimulation: () => void;
}

function targetMessage(required: RequiredScores | null): string {
  if (!required) return t.summary.pickHint;
  if (required.status === 'secured') return t.summary.securedMsg;
  if (required.status === 'unreachable') {
    return t.summary.unreachable(required.letter, required.bestLetter ?? '');
  }
  if (required.status === 'reachable') return t.summary.averageNeeded(required.evenDisplay ?? 0);
  return '';
}

/** The right column of the course page: ring, numbers, target, suggestions, simulation. */
export function SummaryPanel({
  course,
  summary,
  shown,
  suggestions,
  required,
  simulating,
  onToggleSimulation,
  onResetSimulation,
}: Props) {
  const distribution = useUi((s) => s.distribution);
  const setDistribution = useUi((s) => s.setDistribution);
  const finished = course.status === 'selesai';
  const message = targetMessage(required);

  return (
    <section aria-label={t.summary.heading} className="grid gap-4">
      <h2 className="font-heading text-2xl">{t.summary.heading}</h2>

      <Card className="grid gap-4">
        {summary.status === 'empty' ? (
          <p className="text-center text-muted">{t.summary.empty}</p>
        ) : (
          <>
            <GradeRing summary={shown} color={course.color as ColorKey} simulating={simulating} />
            <div className="flex flex-wrap justify-center gap-2">
              {simulating && <Chip color="sunshine">{t.summary.simulating}</Chip>}
              {summary.isEstimate && !simulating && (
                <Chip color="sunshine">{t.summary.estimate}</Chip>
              )}
              {finished && <Chip color="mint">{t.summary.finished}</Chip>}
            </div>
            {summary.status === 'running' && (
              <p className="text-center text-muted">
                {t.summary.predictionLine(formatNumber(shown.projected), shown.projectedLetter)}
              </p>
            )}
            <StatChips summary={shown} />
          </>
        )}
      </Card>

      {summary.status === 'running' && (
        <Card className="grid gap-3">
          <TargetPicker
            tiers={suggestions.tiers}
            selected={course.targetGrade}
            onSelect={(letter) => {
              void updateCourse(course.id, { targetGrade: letter });
              const tier = suggestions.tiers.find((r) => r.letter === letter)?.tier;
              if (tier === 'aman') cheer('target-reached');
              else if (tier && tier !== 'mustahil') cheer('target-reachable');
            }}
            onClear={() => updateCourse(course.id, { targetGrade: undefined })}
          />
          <p className="text-sm text-muted">{message}</p>
          <fieldset className="grid gap-1.5">
            <legend className="font-heading text-sm font-medium">{t.summary.distribution}</legend>
            <div className="flex flex-wrap gap-2">
              {(['rata', 'kekuatan'] as const).map((d) => (
                <label key={d} className="relative">
                  <input
                    type="radio"
                    name="distribution"
                    checked={distribution === d}
                    onChange={() => setDistribution(d)}
                    className="peer sr-only"
                  />
                  <span
                    className={cx(
                      'inline-flex rounded-full border-2 border-line px-4 py-1.5 font-heading text-sm',
                      'peer-checked:bg-sunshine peer-checked:text-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-line',
                    )}
                  >
                    {d === 'rata' ? t.summary.even : t.summary.strength}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </Card>
      )}

      <SuggestionCard summary={summary} suggestions={suggestions} />
      <LinkedTasks courseId={course.id} />

      <Card className="grid gap-3">
        {summary.status === 'running' && (
          <>
            <Button
              variant={simulating ? 'primary' : 'secondary'}
              aria-pressed={simulating}
              onClick={onToggleSimulation}
            >
              {t.summary.simulate}
            </Button>
            {simulating && (
              <>
                <p className="text-sm text-muted">{t.summary.simulateHint}</p>
                <Button variant="ghost" size="sm" onClick={onResetSimulation}>
                  {t.summary.resetSimulation}
                </Button>
              </>
            )}
          </>
        )}
        {finished ? (
          <Button
            variant="secondary"
            onClick={() =>
              updateCourse(course.id, { status: 'berjalan', finalLetterOverride: undefined })
            }
          >
            {t.summary.reopen}
          </Button>
        ) : (
          <FinalizeButton course={course} />
        )}
        <BreathButton />
      </Card>
    </section>
  );
}
