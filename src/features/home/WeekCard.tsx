import { SpringRing } from '@/components/motion/SpringRing';
import { Card } from '@/components/ui/Card';
import { t } from '@/copy/id';
import type { Task } from '@/db/types';
import { streakDays, weeklyCompletion } from '@/lib/tasks';

/** This week's completion ring and a gentle streak: a missed day is never an alarm. */
export function WeekCard({ tasks }: { tasks: Task[] }) {
  const today = new Date();
  const { done, total } = weeklyCompletion(tasks, today);
  const streak = streakDays(tasks, today);
  return (
    <section aria-label={t.tasks.home.week}>
      <Card className="flex items-center gap-5">
        <SpringRing value={total === 0 ? 0 : (done / total) * 100} color="mint" size={96}>
          <span className="font-heading text-xl tabular-nums">
            {done}/{total}
          </span>
        </SpringRing>
        <div className="grid gap-1">
          <h2 className="font-heading text-xl">{t.tasks.home.week}</h2>
          <p>{t.tasks.home.weekDone(done, total)}</p>
          <p className="text-muted">
            {streak > 0 ? t.tasks.home.streak(streak) : t.tasks.home.streakRestart}
          </p>
        </div>
      </Card>
    </section>
  );
}
