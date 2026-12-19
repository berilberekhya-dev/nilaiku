import { format } from 'date-fns';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { t } from '@/copy/id';
import type { Task } from '@/db/types';
import { formatDay } from '@/lib/dates';
import { changeStatus } from '@/features/tasks/scorePrompt';

/** Up to five open tasks that are due today or already late. */
export function TodayTasks({ tasks }: { tasks: Task[] }) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const due = tasks
    .filter((x) => x.status !== 'done' && x.dueDate && x.dueDate <= today)
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!))
    .slice(0, 5);
  return (
    <section aria-label={t.tasks.home.today}>
      <Card className="grid gap-3">
        <h2 className="font-heading text-xl">{t.tasks.home.today}</h2>
        {due.length === 0 ? (
          <p className="text-muted">{t.tasks.home.todayEmpty}</p>
        ) : (
          <ul className="grid gap-2">
            {due.map((task) => (
              <li key={task.id} className="flex flex-wrap items-center gap-3">
                <input
                  type="checkbox"
                  checked={false}
                  aria-label={t.tasks.list.tick(task.title)}
                  onChange={() => void changeStatus(task, 'done')}
                  className="size-6 accent-grape"
                />
                <Link to="/tugas" className="min-w-0 flex-1 truncate font-bold hover:underline">
                  {task.title}
                </Link>
                {task.dueDate! < today && <Chip color="coral">{formatDay(task.dueDate!)}</Chip>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
