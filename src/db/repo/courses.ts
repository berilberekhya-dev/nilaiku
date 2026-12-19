import { cloneScale, PRESET_ITB } from '@/lib/grading';
import { db } from '../db';
import { getUserId } from '../identity';
import { COMPONENT_TEMPLATES, type TemplateId } from '../templates';
import type { Component, Course, ID } from '../types';
import {
  componentRefs,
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
    await softDelete(refs);
    return refs;
  });
}
