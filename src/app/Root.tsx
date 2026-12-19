import { MotionConfig } from 'motion/react';
import { useEffect } from 'react';
import { Outlet } from 'react-router';
import { AuthProvider } from '@/auth/AuthProvider';
import { ToastHost } from '@/components/ui/Toast';
import { QuickAddDialog } from '@/features/tasks/QuickAddDialog';
import { ScorePromptDialog } from '@/features/tasks/ScorePromptDialog';
import { useUi } from '@/store/ui';

/** Device-only looks: the theme and reduced motion, applied to the page itself. */
function useDeviceLook() {
  const theme = useUi((s) => s.theme);
  const reduceMotion = useUi((s) => s.reduceMotion);
  useEffect(() => {
    const html = document.documentElement;
    if (theme === 'senja') html.dataset.theme = 'senja';
    else delete html.dataset.theme;
    if (reduceMotion === 'on') html.dataset.reduceMotion = 'true';
    else delete html.dataset.reduceMotion;
  }, [theme, reduceMotion]);
  return reduceMotion === 'on' ? 'always' : reduceMotion === 'off' ? 'never' : 'user';
}

export function Root() {
  const reducedMotion = useDeviceLook();
  return (
    <MotionConfig reducedMotion={reducedMotion}>
      <AuthProvider>
        <Outlet />
        <ToastHost />
        <ScorePromptDialog />
        <QuickAddDialog />
      </AuthProvider>
    </MotionConfig>
  );
}
