import { useReducedMotion } from 'motion/react';
import { useUi } from '@/store/ui';

/** True when motion should be reduced: her own setting, or the system's when it says "system". */
export function useReduceMotion(): boolean {
  const pref = useUi((s) => s.reduceMotion);
  const system = useReducedMotion();
  return pref === 'on' || (pref === 'system' && !!system);
}
