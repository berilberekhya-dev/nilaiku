import { db, type TableName } from '@/db/db';
import { fromRow, TABLES } from './mapping';
import type { SyncClient } from './types';

const EPOCH = '1970-01-01T00:00:00.000Z';

/**
 * Writes pulled rows into Dexie, except rows with a change still waiting to be uploaded. The check
 * and the write are one transaction, so an edit she makes in between cannot be overwritten.
 */
function store(table: TableName, rows: { id: string; updatedAt: string }[]): Promise<number> {
  return db.transaction('rw', db.table(table), db.outbox, async () => {
    const pending = new Set(
      (await db.outbox.where('table').equals(table).toArray()).map((e) => e.rowId),
    );
    const existing = await db.table(table).bulkGet(rows.map((r) => r.id));
    // An equal updatedAt is the very same version, so there is nothing to write.
    const fresh = rows.filter(
      (r, i) => !pending.has(r.id) && existing[i]?.updatedAt !== r.updatedAt,
    );
    await db.table(table).bulkPut(fresh);
    return fresh.length;
  });
}

/**
 * Fetches rows changed on the server since the last pull and stores them locally. A row without
 * a pending local edit is simply replaced by the server's copy; one with a pending edit keeps
 * the local version, which wins when it is uploaded (last write wins).
 * The cursor is the server's own updated_at, read with >= so rows sharing a timestamp are not
 * missed; a page full of one timestamp is retried bigger.
 * A row this version cannot read (a newer app wrote it) is skipped, not allowed to stop the rest.
 * The saved cursor stays at the first unreadable row so that it is read again, and arrives once
 * the app can read it; how many are waiting is kept in meta as `unreadableRows`.
 * Returns how many rows were written.
 */
export async function pull(client: SyncClient, { pageSize = 1000 } = {}): Promise<number> {
  let written = 0;
  let unreadable = 0;
  for (const table of TABLES) {
    const key = `lastPulledAt:${table}`;
    const saved = ((await db.meta.get(key))?.value as string | undefined) ?? EPOCH;
    let since = saved; // where this round has got to; the saved cursor may stay behind it
    let stuckAt: string | null = null;
    let size = pageSize;
    for (;;) {
      const { data, error } = await client
        .from(table)
        .select('*')
        .gte('updated_at', since)
        .order('updated_at', { ascending: true })
        .limit(size);
      if (error) throw new Error(error.message);
      if (!data || data.length === 0) break;

      const requested = size;
      const first = data[0]!.updated_at;
      const last = data[data.length - 1]!.updated_at as string;
      if (data.length === requested && first === last) {
        size *= 2; // one timestamp fills the whole page: ask for more
        continue;
      }
      size = pageSize;

      const readable = [];
      for (const row of data) {
        try {
          readable.push(fromRow(table, row));
        } catch (e) {
          console.warn(`Skipped an unreadable ${table} row`, row.id, e);
          stuckAt ??= row.updated_at as string;
          unreadable++;
        }
      }
      written += await store(table, readable);
      since = last;
      await db.meta.put({ key, value: stuckAt ?? last });
      if (data.length < requested) break;
    }
  }
  await db.meta.put({ key: 'unreadableRows', value: unreadable });
  return written;
}
