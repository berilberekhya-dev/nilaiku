import { db } from '../db';
import type { ID, Item } from '../types';
import { isLive, newId, nextOrder, patch, save, softDelete, stamp, type Deleted } from './core';

/** Creates `count` items named "<component> <n>", continuing after the ones already there. */
export function addItems(componentId: ID, count: number): Promise<Item[]> {
  return db.transaction('rw', db.components, db.items, db.outbox, async () => {
    const component = await db.components.get(componentId);
    const existing = (await db.items.where('componentId').equals(componentId).toArray()).filter(
      isLive,
    );
    const taken = new Set(existing.map((i) => i.name));
    let order = nextOrder(existing);
    let n = existing.length;
    const created: Item[] = [];
    for (let k = 0; k < count; k++) {
      let name: string;
      do name = `${component?.name ?? 'Item'} ${++n}`;
      while (taken.has(name));
      taken.add(name);
      created.push({
        ...stamp(),
        id: newId(),
        componentId,
        name,
        maxScore: 100,
        score: null,
        order: order++,
      });
    }
    await save('items', created);
    return created;
  });
}

/** "+ Item": the next numbered one, like "Kuis 5". */
export const addItem = async (componentId: ID): Promise<Item> =>
  (await addItems(componentId, 1))[0]!;

export const updateItem = (
  id: ID,
  changes: Partial<Pick<Item, 'name' | 'maxScore' | 'customWeight' | 'dueDate' | 'order'>>,
) => patch('items', id, changes);

export const setScore = (id: ID, score: number | null) => patch('items', id, { score });

export async function deleteItem(id: ID): Promise<Deleted> {
  const item = await db.items.get(id);
  const refs: Deleted = item && item.deletedAt === null ? [{ table: 'items', id }] : [];
  await softDelete(refs);
  return refs;
}
