import { describe, expect, it } from 'vitest';
import { comp, course, item, semester } from '@/lib/grading/__tests__/fixtures';
import { assemble } from '../assemble';
import type { Component, Course, Item, Semester } from '../types';

/** Flatten fixture trees into the rows Dexie would hold. */
function rowsOf(trees: ReturnType<typeof semester>[]) {
  const semesters: Semester[] = [];
  const courses: Course[] = [];
  const components: Component[] = [];
  const items: Item[] = [];
  for (const { courses: cs, ...s } of trees) {
    semesters.push(s);
    for (const { components: ks, ...c } of cs) {
      courses.push(c);
      for (const { items: is, ...k } of ks) {
        components.push(k);
        items.push(...is);
      }
    }
  }
  return { semesters, courses, components, items };
}

const sample = () =>
  semester('Semester 1', [
    course({
      name: 'Kimia',
      components: [
        comp('Kuis', 'kuis', 40, [item('Kuis 1', 80), item('Kuis 2', null)]),
        comp('UAS', 'uas', 60, [item('UAS', null)]),
      ],
    }),
  ]);

describe('assemble', () => {
  it('nests rows back into the same trees', () => {
    const tree = sample();
    expect(assemble(rowsOf([tree]))).toEqual([tree]);
  });

  it('sorts every level by order, whatever order the rows come in', () => {
    const rows = rowsOf([sample()]);
    rows.items.reverse();
    rows.components.reverse();
    const [s] = assemble(rows);
    expect(s!.courses[0]!.components.map((c) => c.name)).toEqual(['Kuis', 'UAS']);
    expect(s!.courses[0]!.components[0]!.items.map((i) => i.name)).toEqual(['Kuis 1', 'Kuis 2']);
  });

  it('leaves out soft-deleted rows at every level', () => {
    const rows = rowsOf([sample()]);
    rows.items[1]!.deletedAt = '2026-02-01T00:00:00.000Z';
    rows.components[1]!.deletedAt = '2026-02-01T00:00:00.000Z';
    const [s] = assemble(rows);
    expect(s!.courses[0]!.components).toHaveLength(1);
    expect(s!.courses[0]!.components[0]!.items.map((i) => i.name)).toEqual(['Kuis 1']);
  });

  it('drops a course whose semester is deleted', () => {
    const rows = rowsOf([sample()]);
    rows.semesters[0]!.deletedAt = '2026-02-01T00:00:00.000Z';
    expect(assemble(rows)).toEqual([]);
  });

  it('keeps a course without components or a semester without courses', () => {
    const empty = semester('Kosong', []);
    const bare = semester('Satu', [course({ name: 'Baru' })]);
    const out = assemble(rowsOf([empty, bare]));
    expect(out.map((s) => s.courses.length)).toEqual([0, 1]);
    expect(out[1]!.courses[0]!.components).toEqual([]);
  });
});
