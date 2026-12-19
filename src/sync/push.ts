import { db, type OutboxEntry } from '@/db/db';
import { getUserId } from '@/db/identity';
import { TABLES, toRow } from './mapping';
import type { SyncClient } from './types';

const BATCH = 200;

const keyOf = (e: Pick<OutboxEntry, 'table' | 'rowId'>) => `${e.table}:${e.rowId}`;

/**
 * Postgres said no to the row itself (class 22 bad value, 23 broken constraint, 42 no permission,
 * for example row-level security): sending it again cannot help. A dropped connection has no code.
 */
const turnedDown = (code?: string) => !!code && /^(22|23|42)/.test(code);

/**
 * Uploads queued changes, oldest first. Each touched row is sent once with its latest local
 * state, parents before children. Only the queue entries that were part of this batch are
 * removed, so an edit made while the upload runs stays queued for the next round.
 * Only rows owned by `userId` go up: guest rows are never sent as someone else's data (they are
 * re-owned and queued again when she chooses to keep them).
 * A row the database turns down for good is flagged and skipped from then on, not dropped and not
 * allowed to block the queue behind it; `retryRejected()` gives it another go. A dropped
 * connection still throws and keeps everything. Returns how many entries were handled.
 */
export async function push(client: SyncClient, userId = getUserId()): Promise<number> {
  const batch = await db.outbox
    .orderBy('seq')
    .filter((e) => !e.rejected)
    .limit(BATCH)
    .toArray();
  if (batch.length === 0) return 0;

  const sent = new Set<string>();
  const stuck = new Map<string, string>(); // row -> what the database said
  for (const table of TABLES) {
    const ids = [...new Set(batch.filter((e) => e.table === table).map((e) => e.rowId))];
    if (ids.length === 0) continue;
    const rows = (await db.table(table).bulkGet(ids)).filter((r) => r?.userId === userId);
    if (rows.length === 0) continue;

    const all = await client.from(table).upsert(
      rows.map((r) => toRow(table, r)),
      { onConflict: 'id' },
    );
    if (!all.error) {
      for (const r of rows) sent.add(keyOf({ table, rowId: r.id }));
      continue;
    }
    if (!turnedDown(all.error.code)) throw new Error(all.error.message);

    // one bad row fails the whole statement: find out which, and send the others
    for (const r of rows) {
      const one = await client.from(table).upsert([toRow(table, r)], { onConflict: 'id' });
      const key = keyOf({ table, rowId: r.id });
      if (!one.error) sent.add(key);
      else if (turnedDown(one.error.code)) stuck.set(key, one.error.message);
      else throw new Error(one.error.message);
    }
  }

  const last = batch[batch.length - 1]!.seq!;
  const done = batch.filter((e) => !stuck.has(keyOf(e))).map((e) => e.seq!);
  // an older flagged entry of a row that has now gone up is covered by what was just sent
  const covered = await db.outbox
    .filter((e) => !!e.rejected && e.seq! <= last && sent.has(keyOf(e)))
    .primaryKeys();
  await db.outbox.bulkDelete([...done, ...covered]);
  await db.outbox.bulkPut(
    batch.filter((e) => stuck.has(keyOf(e))).map((e) => ({ ...e, rejected: stuck.get(keyOf(e)) })),
  );
  return batch.length;
}

/** Gives the turned-down rows another go: she pressed retry, or the app has just started. */
export async function retryRejected(): Promise<void> {
  await db.outbox
    .filter((e) => !!e.rejected)
    .modify((e) => {
      delete e.rejected;
    });
}
