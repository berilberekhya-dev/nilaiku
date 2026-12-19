import type { ID } from '@/db/types';
import { courseGrade, withoutRetaken } from './gpa';
import { letterPoints } from './scale';
import { suggestTargets } from './suggest';
import { ceilScore } from './target';
import { DEFAULT_SETTINGS, EPS, type GradingSettings, type SemesterTree, type Tier } from './types';

export interface IpsUpgrade {
  courseId: ID;
  name: string;
  sks: number;
  /** The letter the course is heading for now. */
  from: string;
  /** The letter to aim for. */
  to: string;
  /** Whole-number average the open items need to get `to`. */
  need: number;
  tier: Tier;
}

export interface IpsPlan {
  /** IPS proyeksi now; null before any course exists. */
  start: number | null;
  /** IPS once every upgrade in the list is made. */
  result: number | null;
  reached: boolean;
  /** Which courses to aim higher in, in the order they pay off best. */
  upgrades: IpsUpgrade[];
}

/** One letter a course could still reach, and what it costs in extra effort over her pace. */
interface Rung {
  letter: string;
  points: number;
  effort: number;
  need: number;
  tier: Tier;
}

/**
 * Which course targets would reach `target` IPS. Start from the letters the courses are heading
 * for, then keep taking the upgrade with the least extra effort (how far the needed average sits
 * above her pace) per grade point gained (points x SKS), until the IPS is there or nothing more
 * is possible. Finished courses and courses with nothing left to grade stay as they are.
 */
export function planIps(
  semester: SemesterTree,
  target: number,
  settings: GradingSettings = DEFAULT_SETTINGS,
): IpsPlan {
  const courses = withoutRetaken(semester.courses);
  const sks = courses.reduce((sum, c) => sum + c.sks, 0);
  if (sks === 0) return { start: null, result: null, reached: false, upgrades: [] };

  const lanes = courses.map((course) => {
    const base = courseGrade(course, settings);
    const rungs: Rung[] =
      course.status === 'selesai'
        ? []
        : suggestTargets(course, settings)
            .tiers.flatMap((row) => {
              const points = letterPoints(row.letter, course.scale) ?? 0;
              if (row.tier === 'mustahil' || row.r === null || row.gap === null) return [];
              if (points <= base.points) return [];
              return [
                {
                  letter: row.letter,
                  points,
                  effort: Math.max(0, row.gap),
                  need: ceilScore(row.r),
                  tier: row.tier,
                },
              ];
            })
            .sort((a, b) => a.points - b.points);
    return { course, base, rungs, at: -1, touched: Infinity };
  });

  let total = lanes.reduce((sum, l) => sum + l.base.points * l.course.sks, 0);
  const start = total / sks;
  const standing = (l: (typeof lanes)[number]) =>
    l.at < 0
      ? { points: l.base.points, effort: 0 }
      : { points: l.rungs[l.at]!.points, effort: l.rungs[l.at]!.effort };

  for (let step = 0; total / sks < target - EPS; step++) {
    let best: { lane: (typeof lanes)[number]; rung: number; price: number; gain: number } | null =
      null;
    for (const lane of lanes) {
      const now = standing(lane);
      const rung = lane.rungs.findIndex((r, i) => i > lane.at && r.points > now.points);
      if (rung < 0) continue;
      const gain = (lane.rungs[rung]!.points - now.points) * lane.course.sks;
      const price = (lane.rungs[rung]!.effort - now.effort) / gain;
      if (
        !best ||
        price < best.price - EPS ||
        (Math.abs(price - best.price) <= EPS && gain > best.gain)
      ) {
        best = { lane, rung, price, gain };
      }
    }
    if (!best) break;
    best.lane.at = best.rung;
    best.lane.touched = Math.min(best.lane.touched, step);
    total += best.gain;
  }

  const upgrades = lanes
    .filter((l) => l.at >= 0)
    .sort((a, b) => a.touched - b.touched)
    .map((l): IpsUpgrade => {
      const rung = l.rungs[l.at]!;
      return {
        courseId: l.course.id,
        name: l.course.name,
        sks: l.course.sks,
        from: l.base.letter,
        to: rung.letter,
        need: rung.need,
        tier: rung.tier,
      };
    });
  return { start, result: total / sks, reached: total / sks >= target - EPS, upgrades };
}
