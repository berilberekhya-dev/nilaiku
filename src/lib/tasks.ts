import { endOfWeek, format, parseISO, startOfWeek, subDays } from 'date-fns';
import type { Task } from '@/db/types';

const ymd = (d: Date) => format(d, 'yyyy-MM-dd');
const weekOf = (today: Date) => ({
  start: ymd(startOfWeek(today, { weekStartsOn: 1 })),
  end: ymd(endOfWeek(today, { weekStartsOn: 1 })),
});
const completedDay = (t: Task) => (t.completedAt ? ymd(parseISO(t.completedAt)) : undefined);

/** 0-100: done subtasks over all subtasks (automatic), or the number she set (manual). */
export function taskProgress(t: Task): number {
  if (t.progressMode === 'manual') return t.progress;
  if (t.subtasks.length === 0) return t.status === 'done' ? 100 : 0;
  return Math.round((100 * t.subtasks.filter((s) => s.done).length) / t.subtasks.length);
}

export const isOverdue = (t: Task, today: Date): boolean =>
  t.status !== 'done' && !!t.dueDate && t.dueDate < ymd(today);

export interface TaskFilter {
  when?: 'hariIni' | 'mingguIni' | 'terlambat';
  courseId?: string;
  tag?: string;
  search?: string;
}

export function filterTasks(tasks: Task[], f: TaskFilter, today: Date): Task[] {
  const day = ymd(today);
  const week = weekOf(today);
  const q = f.search?.trim().toLowerCase();
  const when = (t: Task) =>
    f.when === 'hariIni'
      ? t.dueDate === day
      : f.when === 'mingguIni'
        ? !!t.dueDate && t.dueDate >= week.start && t.dueDate <= week.end
        : isOverdue(t, today);
  return tasks.filter(
    (t) =>
      (!f.courseId || t.courseId === f.courseId) &&
      (!f.tag || t.tags.includes(f.tag)) &&
      (!q || t.title.toLowerCase().includes(q)) &&
      (!f.when || when(t)),
  );
}

/** Days in a row with at least one task done. Not broken yet while today is still empty. */
export function streakDays(tasks: Task[], today: Date): number {
  const days = new Set(tasks.filter((t) => t.status === 'done').map(completedDay));
  let day = days.has(ymd(today)) ? today : subDays(today, 1);
  let n = 0;
  while (days.has(ymd(day))) {
    n++;
    day = subDays(day, 1);
  }
  return n;
}

/** Tasks due or finished this week (Monday to Sunday), and how many of them are done. */
export function weeklyCompletion(tasks: Task[], today: Date): { done: number; total: number } {
  const { start, end } = weekOf(today);
  const inWeek = (d?: string) => !!d && d >= start && d <= end;
  const relevant = tasks.filter((t) => inWeek(t.dueDate) || inWeek(completedDay(t)));
  return { done: relevant.filter((t) => t.status === 'done').length, total: relevant.length };
}

/** Tasks finished this week (Monday to Sunday): each one waters the sprout. */
export function doneThisWeek(tasks: Task[], today: Date): number {
  const { start, end } = weekOf(today);
  return tasks.filter((t) => {
    const day = t.status === 'done' ? completedDay(t) : undefined;
    return !!day && day >= start && day <= end;
  }).length;
}
