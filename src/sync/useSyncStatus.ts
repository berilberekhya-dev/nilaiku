import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/db';
import { useSyncStore, type SyncStatus } from './status';

/** Sync state for the UI: queued changes waiting for upload count as "syncing". */
export function useSyncStatus() {
  const { status, lastSyncedAt, error } = useSyncStore();
  const counted = useLiveQuery(() => db.outbox.count(), []);
  const pending = counted ?? 0;
  const shown: SyncStatus = status === 'synced' && pending > 0 ? 'syncing' : status;
  // until the first count arrives we cannot say "synced" honestly, so the chip waits
  return { status: shown, pending, ready: counted !== undefined, lastSyncedAt, error };
}
