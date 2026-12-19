import type { SemesterTree } from '@/lib/grading';
import type { Component, Course, Item, Semester } from './types';

const live = <T extends { deletedAt: string | null }>(rows: T[]) =>
  rows.filter((r) => r.deletedAt === null);
const byOrder = <T extends { order: number }>(rows: T[]) =>
  [...rows].sort((a, b) => a.order - b.order);
const group = <T>(rows: T[], key: (r: T) => string) => {
  const map = new Map<string, T[]>();
  for (const r of rows) map.set(key(r), [...(map.get(key(r)) ?? []), r]);
  return map;
};

/**
 * Nests flat rows into semester > course > component > item trees for the grading engine.
 * Soft-deleted rows are left out and every level is sorted by `order`.
 */
export function assemble(rows: {
  semesters: Semester[];
  courses: Course[];
  components: Component[];
  items: Item[];
}): SemesterTree[] {
  const items = group(byOrder(live(rows.items)), (i) => i.componentId);
  const components = group(byOrder(live(rows.components)), (c) => c.courseId);
  const courses = group(byOrder(live(rows.courses)), (c) => c.semesterId);
  return byOrder(live(rows.semesters)).map((s) => ({
    ...s,
    courses: (courses.get(s.id) ?? []).map((c) => ({
      ...c,
      components: (components.get(c.id) ?? []).map((k) => ({ ...k, items: items.get(k.id) ?? [] })),
    })),
  }));
}
