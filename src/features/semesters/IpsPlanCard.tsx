import { useMemo } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { t } from '@/copy/id';
import { updateCourse } from '@/db/repo';
import { planIps, type GradingSettings, type SemesterTree } from '@/lib/grading';
import { formatGpa } from '@/lib/numbers';
import { TIER_COLOR } from '@/lib/tiers';

/** "Which course targets would reach my target IPS?", cheapest upgrades first. */
export function IpsPlanCard({
  semester,
  target,
  settings,
}: {
  semester: SemesterTree;
  target: number;
  settings: GradingSettings;
}) {
  const plan = useMemo(() => planIps(semester, target, settings), [semester, target, settings]);
  if (plan.start === null) return null;

  const wanted = formatGpa(target);
  const reachedAtStart = plan.reached && plan.upgrades.length === 0;
  return (
    <Card className="grid gap-3" aria-label={t.gpa.plan.heading(wanted)} role="region">
      <h2 className="font-heading text-xl">{t.gpa.plan.heading(wanted)}</h2>
      {reachedAtStart ? (
        <p>{t.gpa.plan.met(formatGpa(plan.start))}</p>
      ) : plan.upgrades.length === 0 ? (
        <p>{t.gpa.plan.none}</p>
      ) : (
        <>
          <p className="text-muted">{t.gpa.plan.intro}</p>
          <ul className="grid gap-2">
            {plan.upgrades.map((u) => {
              const course = semester.courses.find((c) => c.id === u.courseId);
              const chosen = course?.targetGrade === u.to;
              return (
                <li
                  key={u.courseId}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border-2 border-line bg-card px-4 py-2"
                >
                  <Link
                    to={`/nilai/${semester.id}/${u.courseId}`}
                    className="font-heading text-lg underline-offset-2 hover:underline"
                  >
                    {u.name}
                  </Link>
                  <Chip color={TIER_COLOR[u.tier]}>{t.gpa.plan.step(u.from, u.to)}</Chip>
                  <span className="text-muted">{t.gpa.plan.need(u.need)}</span>
                  <Button
                    size="sm"
                    variant={chosen ? 'ghost' : 'secondary'}
                    className="ml-auto"
                    disabled={chosen}
                    aria-label={`${chosen ? t.gpa.plan.isTargetLabel : t.gpa.plan.makeTarget}: ${u.name} ${u.to}`}
                    onClick={() => void updateCourse(u.courseId, { targetGrade: u.to })}
                  >
                    {chosen ? t.gpa.plan.isTarget : t.gpa.plan.makeTarget}
                  </Button>
                </li>
              );
            })}
          </ul>
          <p className="font-heading">
            {plan.reached
              ? t.gpa.plan.result(formatGpa(plan.result))
              : t.gpa.plan.short(wanted, formatGpa(plan.result))}
          </p>
        </>
      )}
    </Card>
  );
}
