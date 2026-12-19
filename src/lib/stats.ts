import {
  courseSummary,
  DEFAULT_SETTINGS,
  ipk,
  ips,
  suggestTargets,
  type CourseSummary,
  type CourseTree,
  type GpaResult,
  type GradingSettings,
  type SemesterTree,
  type Tier,
} from '@/lib/grading';

export interface CourseStats {
  summary: CourseSummary;
  /** How realistic her chosen target letter is right now; undefined without a (valid) target. */
  target?: { letter: string; tier: Tier };
}

export function courseStats(
  course: CourseTree,
  settings: GradingSettings = DEFAULT_SETTINGS,
): CourseStats {
  const row = course.targetGrade
    ? suggestTargets(course, settings).tiers.find((r) => r.letter === course.targetGrade)
    : undefined;
  return {
    summary: courseSummary(course, settings),
    target: row ? { letter: row.letter, tier: row.tier } : undefined,
  };
}

/** IPS of every semester (by id) and the IPK over all of them. */
export function semesterStats(
  semesters: SemesterTree[],
  settings: GradingSettings = DEFAULT_SETTINGS,
): { perSemester: Record<string, GpaResult>; ipk: GpaResult } {
  return {
    perSemester: Object.fromEntries(semesters.map((s) => [s.id, ips(s, settings)])),
    ipk: ipk(semesters, settings),
  };
}
