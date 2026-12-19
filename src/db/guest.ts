import { db } from './db';
import { GUEST_ID } from './identity';
import { save } from './repo/core';

const DATA_TABLES = ['semesters', 'courses', 'components', 'items', 'tasks'] as const;

/** Did she enter anything as a guest (the profile alone does not count)? */
export async function hasGuestData(): Promise<boolean> {
  for (const table of DATA_TABLES) {
    if ((await db.table(table).where('userId').equals(GUEST_ID).count()) > 0) return true;
  }
  return false;
}

/**
 * After sign-in: re-own the guest's rows under the account and queue them for upload
 * (keepData), or drop them. The profile she filled in as a guest replaces the account's
 * empty one, but never an account profile she already completed.
 */
export function adoptGuestData(userId: string, { keepData }: { keepData: boolean }): Promise<void> {
  return db.transaction(
    'rw',
    [db.semesters, db.courses, db.components, db.items, db.tasks, db.profiles, db.outbox],
    async () => {
      for (const table of DATA_TABLES) {
        const rows = await db.table(table).where('userId').equals(GUEST_ID).toArray();
        if (keepData) {
          await save(
            table,
            rows.map((r) => ({ ...r, userId })),
          );
        } else {
          await db.table(table).bulkDelete(rows.map((r) => r.id));
        }
      }
      const guest = await db.profiles.get(GUEST_ID);
      if (!guest) return;
      await db.profiles.delete(GUEST_ID);
      const account = await db.profiles.get(userId);
      if (!account || (!account.onboarded && guest.onboarded)) {
        await save('profiles', [{ ...guest, id: userId, userId }]);
      }
    },
  );
}

/** Sign-out: this device keeps nothing of the account. */
export const clearLocalData = (): Promise<void[]> => Promise.all(db.tables.map((t) => t.clear()));
