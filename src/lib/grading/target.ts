import type { ID } from '@/db/types';
import { analyze, type CourseSummary } from './course';
import { bandOf, toLetter } from './scale';
import { DEFAULT_SETTINGS, EPS, type CourseTree, type GradingSettings } from './types';

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const round2 = (x: number) => Math.round(x * 100) / 100;

/** Round a score up to the next whole number (0-100) so she is never short. */
export const ceilScore = (x: number): number => clamp(Math.ceil(x - EPS), 0, 100);

/** Course points still missing for a cut-off, and the score the remaining items need on average. */
export function needFor(
  summary: Pick<CourseSummary, 'secured' | 'remainingWeight'>,
  cutoff: number,
): { need: number; r: number | null } {
  const need = cutoff - summary.secured;
  return { need, r: summary.remainingWeight > EPS ? (need / summary.remainingWeight) * 100 : null };
}

/**
 * One shared shift (delta) so that every remaining item targets pace + delta (kept within 0-100)
 * and the weighted points add up to `need`. Bisection, 60 rounds over -100..100.
 */
export function solveDelta(items: { w: number; pace: number }[], need: number): number {
  const points = (d: number) =>
    items.reduce((sum, it) => sum + (it.w * clamp(it.pace + d, 0, 100)) / 100, 0);
  let lo = -100;
  let hi = 100;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (points(mid) < need) lo = mid;
    else hi = mid;
  }
  return hi; // hi always reaches the need, so the result is never short
}

export type RequiredStatus =
  'complete' | 'secured' | 'reachable' | 'unreachable' | 'unknown-letter';

export interface RequiredItem {
  itemId: ID;
  /** "Rata": the same whole-number score on every remaining item. */
  even: number;
  /** "Sesuai kekuatanmu": a higher target where she is strong, lower where she is weaker. */
  target: number;
  maxScore: number;
  /** The same two targets converted to the item's own scale (17 of 20). */
  evenRaw: number;
  targetRaw: number;
}

export interface RequiredScores {
  status: RequiredStatus;
  letter: string;
  cutoff: number | null;
  /** Course points still missing; 0 or less means secured. */
  need: number;
  /** Exact average needed on the remaining items (can be above 100 when unreachable). */
  evenScore: number | null;
  /** evenScore rounded up to a whole number, for display. */
  evenDisplay: number | null;
  /** Filled only when status is 'reachable'. */
  perItem: RequiredItem[];
  /** The best letter she can still get (unreachable) or the final letter (complete). */
  bestLetter: string | null;
}

export function requiredScores(
  course: CourseTree,
  letter: string,
  settings: GradingSettings = DEFAULT_SETTINGS,
): RequiredScores {
  const { summary, remaining } = analyze(course, settings);
  const band = bandOf(letter, course.scale);
  const base: RequiredScores = {
    status: 'reachable',
    letter,
    cutoff: band?.min ?? null,
    need: 0,
    evenScore: null,
    evenDisplay: null,
    perItem: [],
    bestLetter: null,
  };
  if (!band) return { ...base, status: 'unknown-letter' };

  const { need, r } = needFor(summary, band.min);
  if (r === null) {
    return { ...base, status: 'complete', need, bestLetter: summary.projectedLetter };
  }
  if (need <= EPS) return { ...base, status: 'secured', need };
  if (r > 100 + EPS) {
    return {
      ...base,
      status: 'unreachable',
      need,
      evenScore: r,
      bestLetter: toLetter(summary.max, course.scale),
    };
  }

  const delta = solveDelta(remaining, need);
  const even = ceilScore(r);
  return {
    ...base,
    need,
    evenScore: r,
    evenDisplay: even,
    perItem: remaining.map(({ item, pace }) => {
      const target = ceilScore(pace + delta);
      return {
        itemId: item.id,
        even,
        target,
        maxScore: item.maxScore,
        evenRaw: round2((even * item.maxScore) / 100),
        targetRaw: round2((target * item.maxScore) / 100),
      };
    }),
  };
}
