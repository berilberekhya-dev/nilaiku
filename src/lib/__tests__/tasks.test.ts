import { describe, expect, it } from 'vitest';
import type { Task } from '@/db/types';
import {
  doneThisWeek,
  filterTasks,
  isOverdue,
  streakDays,
  taskProgress,
  weeklyCompletion,
} from '../tasks';

const today = new Date(2026, 11, 19); // Saturday

const task = (o: Partial<Task> = {}): Task => ({
  userId: 'u',
  updatedAt: '2026-12-01T00:00:00.000Z',
  deletedAt: null,
  id: Math.random().toString(36).slice(2),
  title: 'T',
  status: 'todo',
  priority: 'sedang',
  tags: [],
  notes: '',
  subtasks: [],
  progressMode: 'auto',
  progress: 0,
  order: 0,
  ...o,
});

describe('taskProgress', () => {
  it('auto: done subtasks over all subtasks', () => {
    const t = task({
      subtasks: [
        { id: 'a', title: 'a', done: true },
        { id: 'b', title: 'b', done: false },
        { id: 'c', title: 'c', done: true },
      ],
    });
    expect(taskProgress(t)).toBe(67);
  });
  it('auto without subtasks: 0, or 100 once the task is done', () => {
    expect(taskProgress(task())).toBe(0);
    expect(taskProgress(task({ status: 'done' }))).toBe(100);
  });
  it('manual: the number she set', () => {
    expect(taskProgress(task({ progressMode: 'manual', progress: 40 }))).toBe(40);
  });
});

describe('isOverdue', () => {
  it('a past deadline on an open task', () => {
    expect(isOverdue(task({ dueDate: '2026-12-18' }), today)).toBe(true);
  });
  it('not today, not done, not without a deadline', () => {
    expect(isOverdue(task({ dueDate: '2026-12-19' }), today)).toBe(false);
    expect(isOverdue(task({ dueDate: '2026-12-01', status: 'done' }), today)).toBe(false);
    expect(isOverdue(task(), today)).toBe(false);
  });
});

describe('filterTasks', () => {
  const list = [
    task({ id: 'a', title: 'Laporan kimia', dueDate: '2026-12-19', courseId: 'c1', tags: ['lab'] }),
    task({ id: 'b', title: 'Baca bab', dueDate: '2026-12-22', courseId: 'c2' }),
    task({ id: 'c', title: 'Kuis lama', dueDate: '2026-12-10' }),
    task({ id: 'd', title: 'Tanpa tenggat' }),
    task({ id: 'e', title: 'Sudah selesai', dueDate: '2026-12-19', status: 'done' }),
  ];
  const ids = (f: Parameters<typeof filterTasks>[1]) =>
    filterTasks(list, f, today).map((t) => t.id);

  it('without a filter keeps everything', () => {
    expect(ids({})).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
  it('hari ini', () => {
    expect(ids({ when: 'hariIni' })).toEqual(['a', 'e']);
  });
  it('minggu ini: Monday 14 to Sunday 20 December', () => {
    expect(ids({ when: 'mingguIni' })).toEqual(['a', 'e']);
  });
  it('terlambat: past and still open', () => {
    expect(ids({ when: 'terlambat' })).toEqual(['c']);
  });
  it('per mata kuliah and per tag', () => {
    expect(ids({ courseId: 'c2' })).toEqual(['b']);
    expect(ids({ tag: 'lab' })).toEqual(['a']);
  });
  it('search in the title, ignoring capitals', () => {
    expect(ids({ search: 'KIMIA' })).toEqual(['a']);
  });
  it('filters combine', () => {
    expect(ids({ when: 'hariIni', tag: 'lab' })).toEqual(['a']);
  });
});

describe('streakDays', () => {
  const doneOn = (...days: string[]) =>
    days.map((d) => task({ status: 'done', completedAt: `${d}T10:00:00.000Z` }));
  it('counts days in a row up to today', () => {
    expect(streakDays(doneOn('2026-12-19', '2026-12-18', '2026-12-17'), today)).toBe(3);
  });
  it('is not broken yet when only today is still empty', () => {
    expect(streakDays(doneOn('2026-12-18', '2026-12-17'), today)).toBe(2);
  });
  it('is 0 after a missed day, and without any task done', () => {
    expect(streakDays(doneOn('2026-12-16'), today)).toBe(0);
    expect(streakDays([], today)).toBe(0);
  });
  it('counts a day once however many tasks were done', () => {
    expect(streakDays(doneOn('2026-12-19', '2026-12-19', '2026-12-18'), today)).toBe(2);
  });
});

describe('weeklyCompletion', () => {
  it('done over all tasks due or finished this week, as a 0-1 share', () => {
    const list = [
      task({ dueDate: '2026-12-15', status: 'done', completedAt: '2026-12-15T08:00:00.000Z' }),
      task({ dueDate: '2026-12-18', status: 'todo' }),
      task({ dueDate: '2026-12-20', status: 'doing' }),
      task({ dueDate: '2026-12-30', status: 'todo' }), // not this week
    ];
    expect(weeklyCompletion(list, today)).toEqual({ done: 1, total: 3 });
  });
  it('is 0 of 0 on an empty week', () => {
    expect(weeklyCompletion([], today)).toEqual({ done: 0, total: 0 });
  });
});

describe('doneThisWeek', () => {
  it('counts tasks finished from Monday to Sunday of this week, whatever their deadline', () => {
    const finished = (day: string) => task({ status: 'done', completedAt: `${day}T10:00:00.000Z` });
    const list = [
      finished('2026-12-14'), // Monday
      finished('2026-12-20'), // Sunday
      finished('2026-12-13'), // last week
      finished('2026-12-21'), // next week
      task({ dueDate: '2026-12-18' }), // not done
    ];
    expect(doneThisWeek(list, today)).toBe(2);
  });
});
