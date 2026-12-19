import type { GradeScale } from '@/db/types';

export type SellyMood = 'senang' | 'semangat' | 'bangga' | 'peluk' | 'ngantuk';
export type SellyEvent = 'target-reachable' | 'target-reached' | 'task-done' | 'low-score';

const EVENT_MOOD: Record<SellyEvent, SellyMood> = {
  'target-reachable': 'semangat',
  'target-reached': 'bangga',
  'task-done': 'bangga',
  'low-score': 'peluk',
};

/** What just happened wins; otherwise she is sleepy from 23:00 until the early morning. */
export function sellyMood({ hour, event }: { hour: number; event?: SellyEvent }): SellyMood {
  if (event) return EVENT_MOOD[event];
  return hour >= 23 || hour < 4 ? 'ngantuk' : 'senang';
}

/** The sprout grows one stage per task finished this week, and blooms at five. */
export const sproutStage = (doneThisWeek: number): number => Math.min(5, Math.max(0, doneThisWeek));

/** A score under the course's C cut-off (50 when the scale has no C): the app offers a break. */
export const isLowScore = (percent: number, scale: GradeScale): boolean =>
  percent < (scale.bands.find((b) => b.letter === 'C')?.min ?? 50);
