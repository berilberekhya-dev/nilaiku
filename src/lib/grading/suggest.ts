import type { GradeBand } from '@/db/types';
import { analyze, type CourseSummary } from './course';
import { buildInsights, type Insight } from './insights';
import { bandOf } from './scale';
import { neededFor } from './target';
import { DEFAULT_SETTINGS, EPS, type CourseTree, type GradingSettings, type Tier } from './types';

export interface TierRow {
  letter: string;
  cutoff: number;
  /** Course points still missing (0 or less: already secured). */
  need: number;
  /** Average the remaining items need; null when nothing is left to grade. */
  r: number | null;
  /** r minus her current pace. */
  gap: number | null;
  tier: Tier;
}

export interface Suggestions {
  /** Every letter of the scale, highest first. */
  tiers: TierRow[];
  /** The highest letter that is aman or realistis. */
  recommended: string | null;
  /** The next letter up, when it is still possible. */
  challenge: { letter: string; tier: Tier } | null;
  insights: Insight[];
}

/** Needing more than this on average is try hard, whatever the gap says. */
const TRY_HARD_FROM = 95;

function rowFor(
  course: CourseTree,
  band: GradeBand,
  summary: CourseSummary,
  pace: number,
  settings: GradingSettings,
): TierRow {
  const { need, r } = neededFor(course, summary, band, settings);
  const row = { letter: band.letter, cutoff: band.min, need, r, gap: r === null ? null : r - pace };
  if (need <= EPS) return { ...row, tier: 'aman' };
  if (r === null || r > 100 + EPS) return { ...row, tier: 'mustahil' };
  const gap = r - pace;
  let tier: Tier = 'tryhard';
  if (gap <= settings.realisticMargin + EPS) tier = 'realistis';
  else if (gap <= settings.effortMargin + EPS) tier = 'usaha';
  if (r > TRY_HARD_FROM && tier !== 'tryhard') tier = 'tryhard';
  return { ...row, tier };
}

export function suggestTargets(
  course: CourseTree,
  settings: GradingSettings = DEFAULT_SETTINGS,
): Suggestions {
  const { summary } = analyze(course, settings);
  const pace = summary.avg ?? settings.defaultPace;
  const tiers = course.scale.bands.map((b) => rowFor(course, b, summary, pace, settings));

  const at = tiers.findIndex((t) => t.tier === 'aman' || t.tier === 'realistis');
  const recommended = at >= 0 ? tiers[at]!.letter : null;
  const above = at > 0 ? tiers[at - 1]! : undefined;
  const challenge =
    above && above.tier !== 'mustahil' ? { letter: above.letter, tier: above.tier } : null;

  const target = course.targetGrade;
  const goal = target && bandOf(target, course.scale) ? target : (challenge?.letter ?? null);
  return { tiers, recommended, challenge, insights: buildInsights(course, goal, settings) };
}
