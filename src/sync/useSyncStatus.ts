import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/db';
import { useSyncStore, type SyncStatus } from './status';

/** Sync state for the UI: queued changes waiting for upload count as "syncing". */
export function useSyncStatus() {
  const { status, lastSyncedAt, error } = useSyncStore();
  const pending = useLiveQuery(() => db.outbox.count(), [], 0);
  const shown: SyncStatus = status === 'synced' && pending > 0 ? 'syncing' : status;
  return { status: shown, pending, lastSyncedAt, error };
}
