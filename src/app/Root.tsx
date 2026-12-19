import { Outlet } from 'react-router';
import { AuthProvider } from '@/auth/AuthProvider';
import { ToastHost } from '@/components/ui/Toast';
import { QuickAddDialog } from '@/features/tasks/QuickAddDialog';
import { ScorePromptDialog } from '@/features/tasks/ScorePromptDialog';

export function Root() {
  return (
    <AuthProvider>
      <Outlet />
      <ToastHost />
      <ScorePromptDialog />
      <QuickAddDialog />
    </AuthProvider>
  );
}
