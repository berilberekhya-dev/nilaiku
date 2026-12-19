import { Outlet } from 'react-router';
import { AuthProvider } from '@/auth/AuthProvider';
import { ToastHost } from '@/components/ui/Toast';

export function Root() {
  return (
    <AuthProvider>
      <Outlet />
      <ToastHost />
    </AuthProvider>
  );
}
