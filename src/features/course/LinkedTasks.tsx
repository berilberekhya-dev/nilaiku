import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { t } from '@/copy/id';
import { changeStatus } from '@/features/tasks/scorePrompt';
import { useTasks } from '@/features/tasks/useTasks';

/** Tasks linked to this mata kuliah, with a checkbox each. */
export function LinkedTasks({ courseId }: { courseId: string }) {
  const tasks = (useTasks() ?? []).filter((x) => x.courseId === courseId);
  return (
    <section aria-label={t.tasks.linked.heading}>
      <Card className="grid gap-3">
        <h2 className="font-heading text-xl">{t.tasks.linked.heading}</h2>
        {tasks.length === 0 ? (
          <p className="text-muted">{t.tasks.linked.none}</p>
        ) : (
          <ul className="grid gap-2">
            {tasks.map((task) => (
              <li key={task.id} className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={task.status === 'done'}
                  aria-label={t.tasks.list.tick(task.title)}
                  onChange={() => void changeStatus(task, task.status === 'done' ? 'todo' : 'done')}
                  className="size-6 accent-grape"
                />
                <span className={task.status === 'done' ? 'text-muted line-through' : 'font-bold'}>
                  {task.title}
                </span>
              </li>
            ))}
          </ul>
        )}
        <Link to="/tugas" className="w-fit text-sm text-muted underline hover:text-fg">
          {t.pages.tasks}
        </Link>
      </Card>
    </section>
  );
}
