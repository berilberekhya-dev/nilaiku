import { db, type TableName } from '../db';
import { getUserId } from '../identity';
import type { ID, SyncFields } from '../types';

export type Row = { id: ID } & SyncFields;
/** The rows one delete touched, so Undo can bring back exactly those. */
export type Deleted = { table: TableName; id: ID }[];

export const newId = (): ID => crypto.randomUUID();
export const nowIso = (): string => new Date().toISOString();

/** Sync fields for a brand-new row. */
export const stamp = (): SyncFields => ({
  userId: getUserId(),
  updatedAt: nowIso(),
  deletedAt: null,
});

export const isLive = (r: { deletedAt: string | null }) => r.deletedAt === null;

/** Next `order` value after the live rows. */
export const nextOrder = (rows: { order: number; deletedAt: string | null }[]): number => {
  const live = rows.filter(isLive);
  return live.length ? Math.max(...live.map((r) => r.order)) + 1 : 0;
};

/** Write rows and queue each one for sync in the same transaction. The UI never waits for the network. */
export async function save(table: TableName, rows: Row[]): Promise<void> {
  if (rows.length === 0) return;
  const at = nowIso();
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    await db.table(table).bulkPut(rows.map((r) => ({ ...r, updatedAt: at })));
    await db.outbox.bulkAdd(rows.map((r) => ({ table, rowId: r.id, op: 'upsert' as const, at })));
  });
}

/** Change fields of one existing row. */
export async function patch(table: TableName, id: ID, changes: object): Promise<void> {
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    const row = await db.table(table).get(id);
    if (row) await save(table, [{ ...row, ...changes }]);
  });
}

async function setDeletedAt(refs: Deleted, deletedAt: string | null): Promise<void> {
  for (const table of new Set(refs.map((r) => r.table))) {
    const ids = refs.filter((r) => r.table === table).map((r) => r.id);
    const rows = await db.table(table).bulkGet(ids);
    await save(
      table,
      rows.filter((r): r is Row => r !== undefined).map((r) => ({ ...r, deletedAt })),
    );
  }
}

/** Soft delete: hide the rows and sync the change like any update. */
export const softDelete = (refs: Deleted) => setDeletedAt(refs, nowIso());

/** Undo a delete. */
export const restore = (refs: Deleted) =>
  db.transaction('rw', writeScope(), () => setDeletedAt(refs, null));

// Cascades: only rows that are still live, so Undo never brings back something deleted earlier.

export async function itemRefs(componentIds: ID[]): Promise<Deleted> {
  const items = await db.items.where('componentId').anyOf(componentIds).filter(isLive).toArray();
  return items.map((i) => ({ table: 'items', id: i.id }));
}

export async function componentRefs(courseIds: ID[]): Promise<Deleted> {
  const comps = await db.components.where('courseId').anyOf(courseIds).filter(isLive).toArray();
  const items = await itemRefs(comps.map((c) => c.id));
  return [...comps.map((c) => ({ table: 'components' as const, id: c.id })), ...items];
}

export async function courseRefs(semesterIds: ID[]): Promise<Deleted> {
  const courses = await db.courses.where('semesterId').anyOf(semesterIds).filter(isLive).toArray();
  const below = await componentRefs(courses.map((c) => c.id));
  return [...courses.map((c) => ({ table: 'courses' as const, id: c.id })), ...below];
}

/** Every table a cascading change can touch. */
export const writeScope = () => [
  db.semesters,
  db.courses,
  db.components,
  db.items,
  db.tasks,
  db.outbox,
];
