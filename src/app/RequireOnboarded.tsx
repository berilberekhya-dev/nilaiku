import { Navigate, Outlet } from 'react-router';
import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { useProfile } from '@/db/hooks';

/** Everything except sign-in and onboarding needs a finished onboarding. */
export function RequireOnboarded() {
  const profile = useProfile();
  if (profile === undefined) return <BouncingCellLoader />;
  if (!profile?.onboarded) return <Navigate to="/mulai" replace />;
  return <Outlet />;
}
