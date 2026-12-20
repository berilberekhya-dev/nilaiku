import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db';
import {
  addItems,
  addSubtask,
  createCourse,
  createSemester,
  createTask,
  deleteCourse,
  deleteItem,
  deleteSemester,
  deleteTask,
  moveTask,
  restore,
  updateTask,
} from '../repo';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

const live = async () => (await db.tasks.toArray()).filter((t) => t.deletedAt === null);

async function course() {
  const semester = await createSemester({ name: 'S1' });
  const c = await createCourse({
    semesterId: semester.id,
    name: 'Kimia',
    sks: 3,
    color: 'mint',
    emoji: '🧪',
    template: 'standar',
  });
  const [kuis] = await db.components.where('courseId').equals(c.id).sortBy('order');
  const [item] = await addItems(kuis!.id, 1);
  return { semester, course: c, item: item! };
}

describe('createTask', () => {
  it('starts as a medium-priority to-do at the end, queued for sync', async () => {
    const a = await createTask({ title: 'Laporan' });
    const b = await createTask({
      title: 'Baca',
      priority: 'tinggi',
      dueDate: '2026-12-20',
      tags: ['lab'],
    });
    expect(a).toMatchObject({
      status: 'todo',
      priority: 'sedang',
      tags: [],
      subtasks: [],
      progressMode: 'auto',
      progress: 0,
      order: 0,
    });
    expect(b).toMatchObject({ priority: 'tinggi', dueDate: '2026-12-20', tags: ['lab'], order: 1 });
    expect(await db.outbox.where('table').equals('tasks').count()).toBe(2);
  });
});

describe('updateTask', () => {
  it('stamps completedAt when a task is finished and clears it when reopened', async () => {
    const t = await createTask({ title: 'T' });
    await updateTask(t.id, { status: 'done' });
    const done = (await db.tasks.get(t.id))!;
    expect(done.completedAt).toBeDefined();
    expect(done.progress).toBe(100);
    await updateTask(t.id, { status: 'doing' });
    const reopened = (await db.tasks.get(t.id))!;
    expect(reopened.completedAt).toBeUndefined();
    expect(reopened.progress).toBe(0);
  });

  it('keeps the progress in step with the subtasks while it is automatic', async () => {
    const t = await createTask({ title: 'T' });
    await updateTask(t.id, {
      subtasks: [
        { id: 'a', title: 'a', done: true },
        { id: 'b', title: 'b', done: false },
      ],
    });
    expect((await db.tasks.get(t.id))!.progress).toBe(50);
    await updateTask(t.id, { progressMode: 'manual', progress: 80 });
    expect((await db.tasks.get(t.id))!.progress).toBe(80);
  });
});

describe('moveTask', () => {
  it('puts the task in the column at the chosen place and numbers that column again', async () => {
    const a = await createTask({ title: 'A' });
    const b = await createTask({ title: 'B' });
    const c = await createTask({ title: 'C', status: 'doing' });
    await moveTask(a.id, 'doing', 0);
    const rows = await db.tasks.toArray();
    const get = (id: string) => rows.find((r) => r.id === id)!;
    expect(get(a.id)).toMatchObject({ status: 'doing', order: 0 });
    expect(get(c.id)).toMatchObject({ status: 'doing', order: 1 });
    expect(get(b.id)).toMatchObject({ status: 'todo' });
  });

  it('finishing by moving stamps completedAt like any other way', async () => {
    const a = await createTask({ title: 'A' });
    await moveTask(a.id, 'done', 0);
    expect((await db.tasks.get(a.id))!.completedAt).toBeDefined();
  });
});

describe('deleteTask', () => {
  it('hides the task and Undo brings it back', async () => {
    const t = await createTask({ title: 'T' });
    const deleted = await deleteTask(t.id);
    expect(await live()).toHaveLength(0);
    await restore(deleted);
    expect(await live()).toHaveLength(1);
  });
});

describe('tasks linked to a course or an item', () => {
  async function linked() {
    const { course: c, item, semester } = await course();
    const t = await createTask({ title: 'Belajar kuis', courseId: c.id, itemId: item.id });
    const other = await createTask({ title: 'Lain' });
    return { c, item, semester, t, other };
  }
  const link = async (id: string) => {
    const row = (await db.tasks.get(id))!;
    return { courseId: row.courseId, itemId: row.itemId };
  };

  it('keep living, without the link, when the course is deleted, and Undo relinks them', async () => {
    const { c, item, t, other } = await linked();
    const deleted = await deleteCourse(c.id);
    expect(await link(t.id)).toEqual({ courseId: undefined, itemId: undefined });
    expect(await live()).toHaveLength(2);
    expect(await link(other.id)).toEqual({ courseId: undefined, itemId: undefined });
    await restore(deleted);
    expect(await link(t.id)).toEqual({ courseId: c.id, itemId: item.id });
  });

  it('lose only the item link when just the item is deleted', async () => {
    const { c, item, t } = await linked();
    const deleted = await deleteItem(item.id);
    expect(await link(t.id)).toEqual({ courseId: c.id, itemId: undefined });
    await restore(deleted);
    expect(await link(t.id)).toEqual({ courseId: c.id, itemId: item.id });
  });

  it('lose the link when the whole semester is deleted', async () => {
    const { semester, c, item, t } = await linked();
    const deleted = await deleteSemester(semester.id);
    expect(await link(t.id)).toEqual({ courseId: undefined, itemId: undefined });
    await restore(deleted);
    expect(await link(t.id)).toEqual({ courseId: c.id, itemId: item.id });
  });

  it('queue the changed tasks for sync', async () => {
    const { c } = await linked();
    const before = await db.outbox.where('table').equals('tasks').count();
    await deleteCourse(c.id);
    expect(await db.outbox.where('table').equals('tasks').count()).toBe(before + 1);
  });
});

describe('addSubtask', () => {
  it('keeps both steps when two are added before the screen has caught up', async () => {
    const task = await createTask({ title: 'Skripsi' });
    await Promise.all([addSubtask(task.id, 'Bab 1'), addSubtask(task.id, 'Bab 2')]);
    const stored = (await db.tasks.get(task.id))!;
    expect(stored.subtasks.map((s) => s.title).sort()).toEqual(['Bab 1', 'Bab 2']);
    expect(stored.progress).toBe(0); // automatic progress follows the steps
  });
});
