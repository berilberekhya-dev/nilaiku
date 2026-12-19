import { db } from '@/db/db';
import { getUserId } from '@/db/identity';
import { TABLES, toRow } from './mapping';
import type { SyncClient } from './types';

const BATCH = 200;

/**
 * Uploads queued changes, oldest first. Each touched row is sent once with its latest local
 * state, parents before children. Only the queue entries that were part of this batch are
 * removed, so an edit made while the upload runs stays queued for the next round.
 * Only rows owned by `userId` go up: guest rows are never sent as someone else's data (they are
 * re-owned and queued again when she chooses to keep them). Returns how many entries were handled.
 */
export async function push(client: SyncClient, userId = getUserId()): Promise<number> {
  const batch = await db.outbox.orderBy('seq').limit(BATCH).toArray();
  if (batch.length === 0) return 0;

  for (const table of TABLES) {
    const ids = [...new Set(batch.filter((e) => e.table === table).map((e) => e.rowId))];
    if (ids.length === 0) continue;
    const rows = (await db.table(table).bulkGet(ids)).filter((r) => r?.userId === userId);
    if (rows.length === 0) continue;
    const { error } = await client.from(table).upsert(
      rows.map((r) => toRow(table, r)),
      { onConflict: 'id' },
    );
    if (error) throw new Error(error.message);
  }

  await db.outbox.bulkDelete(batch.map((e) => e.seq!));
  return batch.length;
}
