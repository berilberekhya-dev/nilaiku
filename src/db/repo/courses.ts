import { cloneScale, PRESET_ITB } from '@/lib/grading';
import { db } from '../db';
import { getUserId } from '../identity';
import { COMPONENT_TEMPLATES, type TemplateId } from '../templates';
import type { Component, Course, GradeScale, ID } from '../types';
import {
  componentRefs,
  isLive,
  newId,
  nextOrder,
  patch,
  save,
  softDelete,
  stamp,
  writeScope,
  type Deleted,
} from './core';

export interface NewCourse
  extends
    Pick<Course, 'semesterId' | 'name' | 'sks' | 'color' | 'emoji'>,
    Partial<Pick<Course, 'code' | 'lecturer'>> {
  template: TemplateId;
}

/** Creates the course with its template components. The scale is copied from the profile default. */
export function createCourse({ template, ...input }: NewCourse): Promise<Course> {
  return db.transaction('rw', db.courses, db.components, db.profiles, db.outbox, async () => {
    const profile = await db.profiles.get(getUserId());
    const course: Course = {
      ...stamp(),
      ...input,
      id: newId(),
      scale: cloneScale(profile?.defaultScale ?? PRESET_ITB),
      status: 'berjalan',
      order: nextOrder(await db.courses.where('semesterId').equals(input.semesterId).toArray()),
    };
    await save('courses', [course]);
    await save(
      'components',
      COMPONENT_TEMPLATES[template].map((c, order): Component => ({
        ...stamp(),
        ...c,
        id: newId(),
        courseId: course.id,
        itemWeighting: 'equal',
        dropLowest: 0,
        order,
      })),
    );
    return course;
  });
}

export const updateCourse = (
  id: ID,
  changes: Partial<
    Pick<
      Course,
      | 'name'
      | 'code'
      | 'sks'
      | 'lecturer'
      | 'color'
      | 'emoji'
      | 'scale'
      | 'targetGrade'
      | 'finalLetterOverride'
      | 'isRetakeOf'
      | 'status'
      | 'order'
    >
  >,
) => patch('courses', id, changes);

/** Hides the course with its components and items. Returns what Undo needs. */
export function deleteCourse(id: ID): Promise<Deleted> {
  return db.transaction('rw', writeScope(), async () => {
    const course = await db.courses.get(id);
    const refs: Deleted = [
      ...(course && course.deletedAt === null ? [{ table: 'courses' as const, id }] : []),
      ...(await componentRefs([id])),
    ];
    return softDelete(refs);
  });
}

/** The scales courses had before `applyScaleToSemester`, so Undo can put them back. */
export type ScaleUndo = { courseId: ID; scale: GradeScale }[];

/** "Terapkan ke semua mata kuliah semester ini": each live course gets its own copy. */
export function applyScaleToSemester(semesterId: ID, scale: GradeScale): Promise<ScaleUndo> {
  return db.transaction('rw', db.courses, db.outbox, async () => {
    const courses = (await db.courses.where('semesterId').equals(semesterId).toArray()).filter(
      isLive,
    );
    await save(
      'courses',
      courses.map((c) => ({ ...c, scale: cloneScale(scale) })),
    );
    return courses.map((c) => ({ courseId: c.id, scale: c.scale }));
  });
}

export function undoScales(undo: ScaleUndo): Promise<void> {
  return db.transaction('rw', db.courses, db.outbox, async () => {
    const rows = await db.courses.bulkGet(undo.map((u) => u.courseId));
    await save(
      'courses',
      rows.flatMap((c, i) => (c ? [{ ...c, scale: undo[i]!.scale }] : [])),
    );
  });
}

/** Numbers the courses 0, 1, 2... in the order given (drag to reorder). Only moved ones are queued. */
export function reorderCourses(ids: ID[]): Promise<void> {
  return db.transaction('rw', db.courses, db.outbox, async () => {
    const rows = await db.courses.bulkGet(ids);
    await save(
      'courses',
      rows.flatMap((c, order) => (c && c.order !== order ? [{ ...c, order }] : [])),
    );
  });
}
