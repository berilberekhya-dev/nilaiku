import { Chip } from '@/components/ui/Chip';
import { useAuth } from '@/auth/useAuth';
import { t } from '@/copy/id';
import { useSyncStatus } from '@/sync/useSyncStatus';

const COLOR = { synced: 'mint', syncing: 'sky', offline: 'sunshine', error: 'coral' } as const;

/** Header chip with the sync state. Guests have nothing to sync, so it stays away. */
export function SyncChip() {
  const auth = useAuth();
  const { status, error, ready } = useSyncStatus();
  if (auth.status !== 'signedIn' || !ready) return null;
  return (
    <span role="status" className="flex items-center gap-2">
      <Chip color={COLOR[status]} title={error ?? undefined}>
        {t.sync[status]}
      </Chip>
      {status === 'error' && (
        <button
          type="button"
          onClick={() => void auth.syncNow()}
          className="rounded-full border-2 border-line bg-card px-3 py-0.5 text-sm font-bold"
        >
          {t.sync.retry}
        </button>
      )}
    </span>
  );
}
