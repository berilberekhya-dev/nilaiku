import { db } from '../db';
import type { ID, Semester } from '../types';
import {
  courseRefs,
  newId,
  nextOrder,
  patch,
  save,
  softDelete,
  stamp,
  writeScope,
  type Deleted,
} from './core';

export async function createSemester(
  input: Pick<Semester, 'name'> & Partial<Pick<Semester, 'academicYear' | 'term' | 'color'>>,
): Promise<Semester> {
  const semester: Semester = {
    ...stamp(),
    id: newId(),
    name: input.name,
    academicYear: input.academicYear,
    term: input.term,
    color: input.color ?? 'sky',
    order: nextOrder(await db.semesters.toArray()),
  };
  await save('semesters', [semester]);
  return semester;
}

export const updateSemester = (
  id: ID,
  changes: Partial<
    Pick<Semester, 'name' | 'academicYear' | 'term' | 'targetIps' | 'color' | 'order'>
  >,
) => patch('semesters', id, changes);

/** Hides the semester with all its courses, components and items. Returns what Undo needs. */
export function deleteSemester(id: ID): Promise<Deleted> {
  return db.transaction('rw', writeScope(), async () => {
    const semester = await db.semesters.get(id);
    const refs: Deleted = [
      ...(semester && semester.deletedAt === null ? [{ table: 'semesters' as const, id }] : []),
      ...(await courseRefs([id])),
    ];
    await softDelete(refs);
    return refs;
  });
}
