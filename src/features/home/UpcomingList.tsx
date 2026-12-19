import { addDays, format } from 'date-fns';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { t } from '@/copy/id';
import type { Task } from '@/db/types';
import { formatDay } from '@/lib/dates';
import type { CourseInfo } from '@/features/tasks/useTasks';

/** The next seven days: task deadlines and grade items that are due and still have no score. */
export function UpcomingList({
  tasks,
  courses,
}: {
  tasks: Task[];
  courses: Record<string, CourseInfo>;
}) {
  const now = new Date();
  const today = format(now, 'yyyy-MM-dd');
  const end = format(addDays(now, 7), 'yyyy-MM-dd');
  const inRange = (d?: string) => !!d && d >= today && d <= end;

  const rows = [
    ...tasks
      .filter((x) => x.status !== 'done' && inRange(x.dueDate) && x.dueDate !== today)
      .map((x) => ({ key: x.id, date: x.dueDate!, label: x.title, to: '/tugas' })),
    ...Object.values(courses).flatMap((c) =>
      c.items
        .filter((i) => i.score === null && inRange(i.dueDate))
        .map((i) => ({
          key: i.id,
          date: i.dueDate!,
          label: t.tasks.home.gradeDue(i.name, c.name),
          to: `/nilai/${c.semesterId}/${c.id}`,
        })),
    ),
  ].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <section aria-label={t.tasks.home.upcoming}>
      <Card className="grid gap-3">
        <h2 className="font-heading text-xl">{t.tasks.home.upcoming}</h2>
        {rows.length === 0 ? (
          <p className="text-muted">{t.tasks.home.upcomingEmpty}</p>
        ) : (
          <ul className="grid gap-2">
            {rows.map((r) => (
              <li key={r.key} className="flex flex-wrap items-center gap-3">
                <Chip color="sky">{formatDay(r.date)}</Chip>
                <Link to={r.to} className="min-w-0 flex-1 truncate font-bold hover:underline">
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
