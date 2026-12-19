import type { Component, Course, GradeScale, Item } from '@/db/types';
import { cloneScale, PRESET_ITB } from '../presets';
import type { ComponentTree, CourseTree, SemesterTree } from '../types';

// Builders so a test reads like the plan's test-case table.

let seq = 0;
const nextId = (prefix: string) => `${prefix}${++seq}`;
const sync = { userId: 'u1', updatedAt: '2026-01-01T00:00:00.000Z', deletedAt: null };

export function item(
  name: string,
  score: number | null,
  o: { max?: number; customWeight?: number; dueDate?: string } = {},
): Item {
  return {
    ...sync,
    id: nextId('i'),
    componentId: '',
    name,
    maxScore: o.max ?? 100,
    score,
    customWeight: o.customWeight,
    dueDate: o.dueDate,
    order: 0,
  };
}

export function comp(
  name: string,
  kind: Component['kind'],
  weight: number,
  items: Item[],
  o: { itemWeighting?: 'equal' | 'custom'; dropLowest?: number } = {},
): ComponentTree {
  const id = nextId('c');
  return {
    ...sync,
    id,
    courseId: '',
    name,
    kind,
    weight,
    itemWeighting: o.itemWeighting ?? 'equal',
    dropLowest: o.dropLowest ?? 0,
    order: 0,
    items: items.map((it, order) => ({ ...it, componentId: id, order })),
  };
}

export function course(
  o: {
    id?: string;
    name?: string;
    sks?: number;
    components?: ComponentTree[];
    scale?: GradeScale;
    status?: Course['status'];
    finalLetterOverride?: string;
    isRetakeOf?: string;
    targetGrade?: string;
  } = {},
): CourseTree {
  const id = o.id ?? nextId('k');
  return {
    ...sync,
    id,
    semesterId: '',
    name: o.name ?? 'Kimia Dasar',
    sks: o.sks ?? 3,
    color: 'mint',
    emoji: '🧪',
    scale: o.scale ?? cloneScale(PRESET_ITB),
    status: o.status ?? 'berjalan',
    finalLetterOverride: o.finalLetterOverride,
    isRetakeOf: o.isRetakeOf,
    targetGrade: o.targetGrade,
    order: 0,
    components: (o.components ?? []).map((c, order) => ({ ...c, courseId: id, order })),
  };
}

export function semester(name: string, courses: CourseTree[]): SemesterTree {
  const id = nextId('s');
  return {
    ...sync,
    id,
    name,
    order: 0,
    color: 'sky',
    courses: courses.map((c) => ({ ...c, semesterId: id })),
  };
}

/** { "Kuis 1": 80, "Kuis 2": 70, ... } for use inside `kimia({ ...series('Kuis', [80, 70]) })`. */
export function series(prefix: string, values: number[]): Record<string, number> {
  return Object.fromEntries(values.map((v, i) => [`${prefix} ${i + 1}`, v]));
}

/**
 * Fixture "Kimia Dasar" (3 SKS) from the plan: Kuis 20% (Kuis 1-4), Tugas Harian 15% (TH 1-4),
 * UTS 25% (UTS Tulis 70 / UTS Praktikum 30), UAS 25% (UAS Tulis 70 / UAS Praktikum 30),
 * Praktikum 15% (Laporan 1-3). All max 100. Items without an entry in `scores` are ungraded.
 */
export function kimia(
  scores: Record<string, number> = {},
  o: Parameters<typeof course>[0] = {},
): CourseTree {
  const s = (name: string) => scores[name] ?? null;
  const equal = (prefix: string, n: number) =>
    Array.from({ length: n }, (_, i) => item(`${prefix} ${i + 1}`, s(`${prefix} ${i + 1}`)));
  const split = (prefix: string) => [
    item(`${prefix} Tulis`, s(`${prefix} Tulis`), { customWeight: 70 }),
    item(`${prefix} Praktikum`, s(`${prefix} Praktikum`), { customWeight: 30 }),
  ];
  return course({
    ...o,
    components: [
      comp('Kuis', 'kuis', 20, equal('Kuis', 4)),
      comp('Tugas Harian', 'tugas', 15, equal('TH', 4)),
      comp('UTS', 'uts', 25, split('UTS'), { itemWeighting: 'custom' }),
      comp('UAS', 'uas', 25, split('UAS'), { itemWeighting: 'custom' }),
      comp('Praktikum', 'praktikum', 15, equal('Laporan', 3)),
    ],
  });
}
