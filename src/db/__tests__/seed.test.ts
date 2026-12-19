import { beforeEach, describe, expect, it } from 'vitest';
import { courseSummary } from '@/lib/grading';
import { assemble } from '../assemble';
import { db } from '../db';
import { restore } from '../repo';
import { getSampleSemesterId, loadSample, removeSample } from '../seed';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

const trees = async () =>
  assemble({
    semesters: await db.semesters.toArray(),
    courses: await db.courses.toArray(),
    components: await db.components.toArray(),
    items: await db.items.toArray(),
  });

describe('sample data', () => {
  it('loads "Contoh: Semester 1" with Kimia Dasar filled in', async () => {
    const semester = await loadSample();
    expect(semester.name).toBe('Contoh: Semester 1');
    expect(await getSampleSemesterId()).toBe(semester.id);
    const [tree] = await trees();
    expect(tree!.courses.map((c) => c.name)).toEqual(['Kimia Dasar']);
    const kimia = tree!.courses[0]!;
    expect(kimia.components.map((c) => [c.name, c.weight])).toEqual([
      ['Kuis', 20],
      ['Tugas Harian', 15],
      ['UTS', 25],
      ['UAS', 25],
      ['Praktikum', 15],
    ]);
    expect(kimia.components[2]!.items.map((i) => [i.name, i.customWeight])).toEqual([
      ['UTS Tulis', 70],
      ['UTS Praktikum', 30],
    ]);
  });

  it("gives the numbers of the plan's first test case (a strong start, AB)", async () => {
    await loadSample();
    const kimia = (await trees())[0]!.courses[0]!;
    const s = courseSummary(kimia);
    expect(s.secured).toBeCloseTo(27.75);
    expect(s.avg).toBeCloseTo(79.29, 2);
    expect(s.projectedLetter).toBe('AB');
  });

  it('queues everything it creates for sync', async () => {
    await loadSample();
    const tables = new Set((await db.outbox.toArray()).map((e) => e.table));
    expect(tables).toEqual(new Set(['semesters', 'courses', 'components', 'items']));
  });

  it('does not add a second sample while one exists', async () => {
    const first = await loadSample();
    const second = await loadSample();
    expect(second.id).toBe(first.id);
    expect(await trees()).toHaveLength(1);
  });

  it('removes the sample with one call, undoable, and can load it again afterwards', async () => {
    await loadSample();
    const deleted = await removeSample();
    expect(await trees()).toEqual([]);
    expect(await getSampleSemesterId()).toBeUndefined();

    await restore(deleted!);
    expect(await trees()).toHaveLength(1);

    await removeSample();
    const again = await loadSample();
    expect(await getSampleSemesterId()).toBe(again.id);
  });

  it('removing when there is no sample does nothing', async () => {
    expect(await removeSample()).toBeNull();
  });

  it("leaves the user's own semesters alone", async () => {
    await db.semesters.add({
      id: 'mine',
      userId: 'guest',
      updatedAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
      name: 'Semester Saya',
      order: 0,
      color: 'sky',
    });
    await loadSample();
    await removeSample();
    expect((await trees()).map((s) => s.name)).toEqual(['Semester Saya']);
  });
});
