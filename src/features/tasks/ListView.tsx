import { endOfWeek, format } from 'date-fns';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { inputClass } from '@/components/ui/Field';
import { t } from '@/copy/id';
import type { Task } from '@/db/types';
import { isOverdue, taskProgress } from '@/lib/tasks';
import { TaskRow } from './TaskRow';
import type { CourseInfo } from './useTasks';

type SortKey = 'order' | 'title' | 'due' | 'priority' | 'progress' | 'course';
type GroupKey = 'none' | 'course' | 'due';

const RANK = { rendah: 0, sedang: 1, tinggi: 2 } as const;

function compare(key: SortKey, courses: Record<string, CourseInfo>) {
  const name = (x: Task) => (x.courseId ? (courses[x.courseId]?.name ?? '') : '');
  return (a: Task, b: Task) => {
    switch (key) {
      case 'title':
        return a.title.localeCompare(b.title, 'id');
      case 'due':
        return (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'); // no deadline goes last
      case 'priority':
        return RANK[a.priority] - RANK[b.priority];
      case 'progress':
        return taskProgress(a) - taskProgress(b);
      case 'course':
        return name(a).localeCompare(name(b), 'id');
      default:
        return a.order - b.order;
    }
  };
}

function groupOf(
  task: Task,
  by: GroupKey,
  courses: Record<string, CourseInfo>,
  today: Date,
): string {
  if (by === 'course') {
    return (task.courseId && courses[task.courseId]?.name) || t.tasks.list.noCourse;
  }
  const day = format(today, 'yyyy-MM-dd');
  const weekEnd = format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd');
  if (!task.dueDate) return t.tasks.list.noDate;
  if (isOverdue(task, today)) return t.tasks.list.overdue;
  if (task.dueDate === day) return t.tasks.list.today;
  return task.dueDate <= weekEnd ? t.tasks.list.thisWeek : t.tasks.list.later;
}

export function ListView({
  tasks,
  courses,
  onOpen,
}: {
  tasks: Task[];
  courses: Record<string, CourseInfo>;
  onOpen: (id: string) => void;
}) {
  const [sort, setSort] = useState<SortKey>('order');
  const [desc, setDesc] = useState(false);
  const [group, setGroup] = useState<GroupKey>('none');

  const groups = useMemo(() => {
    const sorted = [...tasks].sort(compare(sort, courses));
    if (desc) sorted.reverse();
    const today = new Date();
    const map = new Map<string, Task[]>();
    for (const task of sorted) {
      const g = group === 'none' ? '' : groupOf(task, group, courses, today);
      map.set(g, [...(map.get(g) ?? []), task]);
    }
    return [...map.entries()];
  }, [tasks, courses, sort, desc, group]);

  const sorts: [SortKey, string][] = [
    ['order', t.tasks.list.sortBy('urutan')],
    ['title', t.tasks.list.title],
    ['due', t.tasks.list.due],
    ['priority', t.tasks.list.priority],
    ['progress', t.tasks.list.progress],
    ['course', t.tasks.list.course],
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={t.tasks.list.sortBy('')}
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className={`${inputClass} w-auto rounded-full py-1 text-sm`}
        >
          {sorts.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          variant="secondary"
          aria-pressed={desc}
          onClick={() => setDesc((d) => !d)}
        >
          {desc ? '↓' : '↑'}
        </Button>
        <select
          aria-label={t.tasks.list.groupBy}
          value={group}
          onChange={(e) => setGroup(e.target.value as GroupKey)}
          className={`${inputClass} w-auto rounded-full py-1 text-sm`}
        >
          <option value="none">{t.tasks.list.groupNone}</option>
          <option value="course">{t.tasks.list.groupCourse}</option>
          <option value="due">{t.tasks.list.groupDue}</option>
        </select>
      </div>
      {groups.map(([name, list]) => (
        <section key={name} aria-label={name || undefined} className="grid gap-2">
          {name && <h3 className="font-heading text-lg">{name}</h3>}
          <ul className="grid gap-2">
            {list.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                course={task.courseId ? courses[task.courseId] : undefined}
                onOpen={() => onOpen(task.id)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
