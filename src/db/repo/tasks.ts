import { taskProgress } from '@/lib/tasks';
import { db } from '../db';
import type { ID, Task } from '../types';
import { isLive, newId, nextOrder, nowIso, save, softDelete, stamp, type Deleted } from './core';

type NewTask = Pick<Task, 'title'> &
  Partial<Pick<Task, 'status' | 'priority' | 'dueDate' | 'courseId' | 'itemId' | 'tags' | 'notes'>>;

type TaskChanges = Partial<
  Pick<
    Task,
    | 'title'
    | 'status'
    | 'priority'
    | 'dueDate'
    | 'courseId'
    | 'itemId'
    | 'tags'
    | 'notes'
    | 'subtasks'
    | 'progressMode'
    | 'progress'
    | 'order'
  >
>;

/** Applies changes with the rules that go with them: completedAt follows the status, and the
 *  progress follows the subtasks while it is automatic. */
function applyChanges(task: Task, changes: TaskChanges): Task {
  const next: Task = { ...task, ...changes };
  if (changes.status && changes.status !== task.status) {
    next.completedAt = changes.status === 'done' ? nowIso() : undefined;
  }
  if (next.progressMode === 'auto') next.progress = taskProgress(next);
  return next;
}

export async function createTask(input: NewTask): Promise<Task> {
  const base: Task = {
    ...stamp(),
    id: newId(),
    title: input.title,
    status: 'todo',
    priority: input.priority ?? 'sedang',
    dueDate: input.dueDate,
    courseId: input.courseId,
    itemId: input.itemId,
    tags: input.tags ?? [],
    notes: input.notes ?? '',
    subtasks: [],
    progressMode: 'auto',
    progress: 0,
    order: nextOrder(await db.tasks.toArray()),
  };
  const task = applyChanges(base, input.status ? { status: input.status } : {});
  await save('tasks', [task]);
  return task;
}

export function updateTask(id: ID, changes: TaskChanges): Promise<void> {
  return db.transaction('rw', db.tasks, db.outbox, async () => {
    const row = await db.tasks.get(id);
    if (row) await save('tasks', [applyChanges(row, changes)]);
  });
}

/** Adds a step to the stored task, not to the copy on screen, so two quick adds both stay. */
export function addSubtask(id: ID, title: string): Promise<void> {
  return db.transaction('rw', db.tasks, db.outbox, async () => {
    const row = await db.tasks.get(id);
    if (!row) return;
    const subtasks = [...row.subtasks, { id: newId(), title, done: false }];
    await save('tasks', [applyChanges(row, { subtasks })]);
  });
}

/** Drops the task into a board column at `index` and numbers that column again. */
export function moveTask(id: ID, status: Task['status'], index: number): Promise<void> {
  return db.transaction('rw', db.tasks, db.outbox, async () => {
    const live = (await db.tasks.toArray()).filter(isLive);
    const moving = live.find((t) => t.id === id);
    if (!moving) return;
    const column = live
      .filter((t) => t.status === status && t.id !== id)
      .sort((a, b) => a.order - b.order);
    column.splice(Math.min(Math.max(index, 0), column.length), 0, moving);
    const changed = column
      .map((t, order) => (t.id === id ? applyChanges(t, { status, order }) : { ...t, order }))
      .filter(
        (t, i) => t.order !== column[i]!.order || t.status !== column[i]!.status || t.id === id,
      );
    await save('tasks', changed);
  });
}

export const deleteTask = (id: ID): Promise<Deleted> => softDelete([{ table: 'tasks', id }]);
