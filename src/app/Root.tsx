import { Outlet } from 'react-router';
import { ToastHost } from '@/components/ui/Toast';

export function Root() {
  return (
    <>
      <Outlet />
      <ToastHost />
    </>
  );
}
