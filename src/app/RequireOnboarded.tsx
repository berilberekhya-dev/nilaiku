import { useLiveQuery } from 'dexie-react-hooks';
import { Navigate, Outlet } from 'react-router';
import { useAuth } from '@/auth/useAuth';
import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { db } from '@/db/db';
import { useProfile } from '@/db/hooks';
import { useSyncStore } from '@/sync/status';

/**
 * Everything except sign-in and onboarding needs an onboarded profile. New visitors meet the
 * sign-in page first (unless the app has no accounts, or they chose to try it as a guest).
 */
export function RequireOnboarded() {
  const profile = useProfile();
  const auth = useAuth();
  const guestChosen = useLiveQuery(async () => !!(await db.meta.get('guestChosen')), []);
  // a signed-in device waits for the first sync: the account may already have a profile
  const firstSyncDone = useSyncStore(
    (s) => s.lastSyncedAt !== null || s.status === 'offline' || s.status === 'error',
  );

  if (profile === undefined || auth.status === 'loading' || guestChosen === undefined) {
    return <BouncingCellLoader />;
  }
  if (profile?.onboarded) return <Outlet />;
  if (auth.status === 'signedIn') {
    return firstSyncDone ? <Navigate to="/mulai" replace /> : <BouncingCellLoader />;
  }
  return <Navigate to={auth.configured && !guestChosen ? '/masuk' : '/mulai'} replace />;
}
