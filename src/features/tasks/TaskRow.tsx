import { useState } from 'react';
import { Chip } from '@/components/ui/Chip';
import { t } from '@/copy/id';
import { updateTask } from '@/db/repo';
import type { Task } from '@/db/types';
import { cx } from '@/lib/cx';
import { formatDay } from '@/lib/dates';
import { isOverdue, taskProgress } from '@/lib/tasks';
import { PRIORITY_COLOR } from './priority';
import { changeStatus } from './scorePrompt';
import type { CourseInfo } from './useTasks';

function InlineTitle({ task, onOpen }: { task: Task; onOpen: () => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft !== null) {
    const done = (save: boolean) => {
      if (save && draft.trim() && draft.trim() !== task.title)
        void updateTask(task.id, { title: draft.trim() });
      setDraft(null);
    };
    return (
      <input
        autoFocus
        aria-label={t.tasks.panel.titleLabel}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => done(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') done(true);
          if (e.key === 'Escape') done(false);
        }}
        className="min-w-0 flex-1 rounded-xl border-2 border-line bg-card px-2 py-1"
      />
    );
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      onDoubleClick={() => setDraft(task.title)}
      className={cx(
        'min-w-0 flex-1 truncate text-left font-bold',
        task.status === 'done' && 'text-muted line-through',
      )}
    >
      {task.title}
    </button>
  );
}

/** One task in the list: checkbox, title (double-click to rename), course, deadline, priority, progress. */
export function TaskRow({
  task,
  course,
  onOpen,
}: {
  task: Task;
  course?: CourseInfo;
  onOpen: () => void;
}) {
  const overdue = isOverdue(task, new Date());
  const progress = taskProgress(task);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border-2 border-line/25 bg-card p-3">
      <input
        type="checkbox"
        checked={task.status === 'done'}
        aria-label={t.tasks.list.tick(task.title)}
        onChange={() => void changeStatus(task, task.status === 'done' ? 'todo' : 'done')}
        className="size-6 shrink-0 accent-grape"
      />
      <InlineTitle task={task} onOpen={onOpen} />
      {course && (
        <Chip color={course.color}>
          {course.emoji} {course.name}
        </Chip>
      )}
      {task.dueDate && (
        <Chip color={overdue ? 'coral' : undefined}>
          {overdue ? `${t.tasks.list.overdue} · ` : ''}
          {formatDay(task.dueDate)}
        </Chip>
      )}
      <Chip color={PRIORITY_COLOR[task.priority]}>{t.tasks.priorities[task.priority]}</Chip>
      <div
        role="progressbar"
        aria-label={t.tasks.list.progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        className="h-2.5 w-20 overflow-hidden rounded-full border-2 border-line bg-card"
      >
        <div className="h-full bg-mint" style={{ width: `${progress}%` }} />
      </div>
    </li>
  );
}
