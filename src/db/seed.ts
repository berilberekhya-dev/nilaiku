import { db } from './db';
import { createCourse, createSemester, deleteSemester, updateComponent } from './repo';
import { isLive, newId, save, stamp, type Deleted } from './repo/core';
import type { Item, Semester } from './types';

const SAMPLE_KEY = 'sampleSemesterId';

/** The id of the sample semester, while it exists. */
export async function getSampleSemesterId(): Promise<string | undefined> {
  const id = (await db.meta.get(SAMPLE_KEY))?.value as string | undefined;
  const semester = id ? await db.semesters.get(id) : undefined;
  return semester && isLive(semester) ? id : undefined;
}

/** "Contoh: Semester 1" with Kimia Dasar filled in (a strong start, nothing from the exams yet). */
export async function loadSample(): Promise<Semester> {
  const existing = await getSampleSemesterId();
  if (existing) return (await db.semesters.get(existing))!;

  const semester = await createSemester({ name: 'Contoh: Semester 1' });
  const course = await createCourse({
    semesterId: semester.id,
    name: 'Kimia Dasar',
    sks: 3,
    color: 'mint',
    emoji: '🧪',
    template: 'standar',
  });
  const [kuis, tugas, uts, uas, praktikum] = await db.components
    .where('courseId')
    .equals(course.id)
    .sortBy('order');
  await updateComponent(uts!.id, { itemWeighting: 'custom' });
  await updateComponent(uas!.id, { itemWeighting: 'custom' });

  const row = (
    componentId: string,
    name: string,
    score: number | null,
    order: number,
    customWeight?: number,
  ): Item => ({
    ...stamp(),
    id: newId(),
    componentId,
    name,
    maxScore: 100,
    score,
    customWeight,
    order,
  });
  const numbered = (componentId: string, prefix: string, scores: (number | null)[]) =>
    scores.map((s, i) => row(componentId, `${prefix} ${i + 1}`, s, i));

  await save('items', [
    ...numbered(kuis!.id, 'Kuis', [80, 70, 90, 60]),
    ...numbered(tugas!.id, 'Tugas Harian', [85, 90, 80, 85]),
    row(uts!.id, 'UTS Tulis', null, 0, 70),
    row(uts!.id, 'UTS Praktikum', null, 1, 30),
    row(uas!.id, 'UAS Tulis', null, 0, 70),
    row(uas!.id, 'UAS Praktikum', null, 1, 30),
    ...numbered(praktikum!.id, 'Laporan', [null, null, null]),
  ]);
  await db.meta.put({ key: SAMPLE_KEY, value: semester.id });
  return semester;
}

/** Removes the sample semester. Returns what Undo needs, or null when there is no sample. */
export async function removeSample(): Promise<Deleted | null> {
  const id = await getSampleSemesterId();
  return id ? deleteSemester(id) : null;
}
