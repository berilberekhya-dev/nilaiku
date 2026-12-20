import type { GradeBand, GradeScale } from '@/db/types';
import { EPS } from './types';

/** Round by the scale's rule: none, 2 decimals, or a whole number (always half up). */
export function roundScore(score: number, rounding: GradeScale['rounding']): number {
  if (rounding === 'integer') return Math.floor(score + 0.5 + EPS);
  if (rounding === 'decimals2') return Math.floor(score * 100 + 0.5 + EPS) / 100;
  return score;
}

/**
 * The lowest raw score that still lands in a band with this cut-off once the scale's rounding is
 * applied. With whole-number rounding 79.5 already counts as 80, half a point below the cut-off,
 * so the needed-score math must agree with the letter toLetter shows.
 * shortcut: two decimals and no rounding keep the exact cut-off, as the plan's numbers do (the
 * gap is at most 0.005, below what is shown); change this if a scale ever rounds coarser.
 */
export function reachCutoff(min: number, rounding: GradeScale['rounding']): number {
  return rounding === 'integer' ? Math.ceil(min - EPS) - 0.5 : min;
}

/** The first band whose cut-off is at most the rounded score. */
export function toLetter(score: number, scale: GradeScale): string {
  const rounded = roundScore(score, scale.rounding);
  const band =
    scale.bands.find((b) => b.min <= rounded + EPS) ?? scale.bands[scale.bands.length - 1];
  return band?.letter ?? '';
}

export const bandOf = (letter: string, scale: GradeScale): GradeBand | undefined =>
  scale.bands.find((b) => b.letter === letter);

/** Points of a letter, or undefined when the scale has no such letter (it may have been edited). */
export const letterPoints = (letter: string, scale: GradeScale): number | undefined =>
  bandOf(letter, scale)?.points;

export type ScaleProblem =
  | 'no-bands'
  | 'blank-letter'
  | 'duplicate-letter'
  | 'not-descending'
  | 'lowest-not-zero'
  | 'min-out-of-range'
  | 'points-invalid';

/** Empty list means the scale is usable. */
export function validateScale({ bands }: GradeScale): ScaleProblem[] {
  const problems = new Set<ScaleProblem>();
  if (bands.length === 0) problems.add('no-bands');
  const letters = new Set<string>();
  bands.forEach((b, i) => {
    const letter = b.letter.trim();
    if (!letter) problems.add('blank-letter');
    else if (letters.has(letter)) problems.add('duplicate-letter');
    letters.add(letter);
    if (!(b.min >= 0 && b.min <= 100)) problems.add('min-out-of-range');
    if (!(b.points >= 0)) problems.add('points-invalid');
    if (i > 0 && !(b.min < bands[i - 1]!.min)) problems.add('not-descending');
  });
  if (bands.length > 0 && bands[bands.length - 1]!.min !== 0) problems.add('lowest-not-zero');
  return [...problems];
}
