import { db } from '../db';
import type { Component, ID } from '../types';
import {
  itemRefs,
  newId,
  nextOrder,
  patch,
  save,
  softDelete,
  stamp,
  writeScope,
  type Deleted,
} from './core';

export async function createComponent(
  courseId: ID,
  input: Pick<Component, 'name' | 'kind' | 'weight'>,
): Promise<Component> {
  const component: Component = {
    ...stamp(),
    ...input,
    id: newId(),
    courseId,
    itemWeighting: 'equal',
    dropLowest: 0,
    order: nextOrder(await db.components.where('courseId').equals(courseId).toArray()),
  };
  await save('components', [component]);
  return component;
}

export const updateComponent = (
  id: ID,
  changes: Partial<
    Pick<Component, 'name' | 'kind' | 'weight' | 'itemWeighting' | 'dropLowest' | 'order'>
  >,
) => patch('components', id, changes);

/** Hides the component with its items. Returns what Undo needs. */
export function deleteComponent(id: ID): Promise<Deleted> {
  return db.transaction('rw', writeScope(), async () => {
    const component = await db.components.get(id);
    const refs: Deleted = [
      ...(component && component.deletedAt === null ? [{ table: 'components' as const, id }] : []),
      ...(await itemRefs([id])),
    ];
    await softDelete(refs);
    return refs;
  });
}
