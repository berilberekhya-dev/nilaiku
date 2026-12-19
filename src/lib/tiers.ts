import type { Tier } from '@/lib/grading';
import type { ColorKey } from './colors';

/** Each suggestion tier has one fixed color. */
export const TIER_COLOR: Record<Tier, ColorKey> = {
  aman: 'mint',
  realistis: 'sky',
  usaha: 'sunshine',
  tryhard: 'coral',
  mustahil: 'stone',
};
