import { create } from 'zustand';

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'error';

interface SyncState {
  status: SyncStatus;
  lastSyncedAt: string | null;
  error: string | null;
}

export const useSyncStore = create<SyncState>(() => ({
  status: 'synced',
  lastSyncedAt: null,
  error: null,
}));

export const setSync = (patch: Partial<SyncState>) => useSyncStore.setState(patch);
