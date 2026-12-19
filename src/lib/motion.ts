import { useUi } from '@/store/ui';

/** Reduced motion: her own setting, or the system's when the setting says "system". */
export function prefersReducedMotion(pref = useUi.getState().reduceMotion): boolean {
  if (pref === 'on') return true;
  if (pref === 'off') return false;
  return (
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
