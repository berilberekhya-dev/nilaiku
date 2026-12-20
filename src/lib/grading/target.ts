import type { ID } from '@/db/types';
import type { GradeBand } from '@/db/types';
import { analyze, finalAtUniform, type CourseSummary } from './course';
import { bandOf, reachCutoff, toLetter } from './scale';
import { DEFAULT_SETTINGS, EPS, type CourseTree, type GradingSettings } from './types';

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
// Rounded UP to two decimals, so typing the shown number can never land just below the cut-off.
const ceil2 = (x: number) => Math.ceil(x * 100 - 1e-6) / 100;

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
 * What it takes to land in a band: the course points still missing, and the average the open
 * items need. The cut-off is the lowest raw score that still rounds into the band. While a
 * "drop lowest" waits for its last item the plain formula is too pessimistic, so the average is
 * found by trying scores (the final score only ever goes up with them).
 */
export function neededFor(
  course: CourseTree,
  summary: CourseSummary,
  band: GradeBand,
  settings: GradingSettings = DEFAULT_SETTINGS,
): { need: number; r: number | null } {
  const reach = reachCutoff(band.min, course.scale.rounding);
  const plain = needFor(summary, reach);
  if (plain.r === null || !summary.components.some((c) => c.dropPending)) return plain;
  if (finalAtUniform(course, 100, settings) < reach - EPS) return plain; // out of reach even then
  let lo = 0;
  let hi = 100;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (finalAtUniform(course, mid, settings) < reach - EPS) lo = mid;
    else hi = mid;
  }
  return { need: plain.need, r: hi };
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

  const { need, r } = neededFor(course, summary, band, settings);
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

  // with a drop still pending the strength-based split is not exact: every item gets the even score
  const pendingDrop = summary.components.some((c) => c.dropPending);
  const delta = pendingDrop ? 0 : solveDelta(remaining, need);
  const even = ceilScore(r);
  return {
    ...base,
    need,
    evenScore: r,
    evenDisplay: even,
    perItem: remaining.map(({ item, pace }) => {
      const target = pendingDrop ? even : ceilScore(pace + delta);
      return {
        itemId: item.id,
        even,
        target,
        maxScore: item.maxScore,
        evenRaw: ceil2((even * item.maxScore) / 100),
        targetRaw: ceil2((target * item.maxScore) / 100),
      };
    }),
  };
}
