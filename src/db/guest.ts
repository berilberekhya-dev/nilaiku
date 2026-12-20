import { withOwnIds, type Backup } from './backup';
import { db } from './db';
import { GUEST_ID } from './identity';
import { save, type Row } from './repo/core';

const DATA_TABLES = ['semesters', 'courses', 'components', 'items', 'tasks'] as const;

/** Did she enter anything as a guest (the profile alone does not count)? */
export async function hasGuestData(): Promise<boolean> {
  for (const table of DATA_TABLES) {
    if ((await db.table(table).where('userId').equals(GUEST_ID).count()) > 0) return true;
  }
  return false;
}

/**
 * Rows on this device that belong to nobody signed in now: what she entered as a guest, or what a
 * login left behind when it ended on its own before everything was uploaded.
 */
export async function hasLeftoverData(userId: string): Promise<boolean> {
  for (const table of DATA_TABLES) {
    if (
      (await db
        .table(table)
        .filter((r) => r.userId !== userId)
        .count()) > 0
    )
      return true;
  }
  return false;
}

/**
 * After sign-in: re-own those leftover rows (guest or an earlier login's) under the account and
 * queue them for upload (keepData), or drop them. The profile that came with them replaces the
 * account's empty one, but never an account profile she already completed.
 * Rows an earlier login already uploaded get new ids: the server still holds the old ids under
 * that account, and it turns down an id that belongs to someone else. Guest rows were never
 * uploaded, so they keep theirs.
 */
export async function adoptGuestData(
  userId: string,
  { keepData }: { keepData: boolean },
): Promise<void> {
  // worked out before the transaction: the new ids need a digest, which must not wait inside one
  const left = {} as Record<(typeof DATA_TABLES)[number], Row[]>;
  for (const table of DATA_TABLES) {
    left[table] = await db
      .table(table)
      .filter((r) => r.userId !== userId)
      .toArray();
  }
  const ofAccounts = (rows: Row[]) => rows.filter((r) => r.userId !== GUEST_ID);
  const renamed = keepData
    ? await withOwnIds(
        {
          semesters: ofAccounts(left.semesters),
          courses: ofAccounts(left.courses),
          components: ofAccounts(left.components),
          items: ofAccounts(left.items),
          tasks: ofAccounts(left.tasks),
          profile: null,
        } as unknown as Backup['tables'],
        userId,
      )
    : null;

  return db.transaction(
    'rw',
    [db.semesters, db.courses, db.components, db.items, db.tasks, db.profiles, db.outbox],
    async () => {
      for (const table of DATA_TABLES) {
        if (!keepData) {
          await db.table(table).bulkDelete(left[table].map((r) => r.id));
          continue;
        }
        const guestRows = left[table].filter((r) => r.userId === GUEST_ID);
        await db.table(table).bulkDelete(ofAccounts(left[table]).map((r) => r.id));
        await save(
          table,
          [...guestRows, ...(renamed![table] as Row[])].map((r) => ({ ...r, userId })),
        );
      }
      const strangers = (await db.profiles.toArray()).filter((p) => p.id !== userId);
      if (strangers.length === 0) return;
      await db.profiles.bulkDelete(strangers.map((p) => p.id));
      const donor = strangers.find((p) => p.onboarded) ?? strangers[0]!;
      const account = await db.profiles.get(userId);
      if (!account || (!account.onboarded && donor.onboarded)) {
        await save('profiles', [{ ...donor, id: userId, userId }]);
      }
    },
  );
}

/** Sign-out: this device keeps nothing of the account. */
export const clearLocalData = (): Promise<void> =>
  db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear();
  });
