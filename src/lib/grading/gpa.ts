import { courseSummary } from './course';
import { letterPoints } from './scale';
import {
  DEFAULT_SETTINGS,
  type CourseTree,
  type GradingSettings,
  type SemesterTree,
} from './types';

export interface Gpa {
  /** IPS or IPK at full precision (show 2 decimals); null when there are no SKS yet. */
  value: number | null;
  sks: number;
  /** Sum of letter points x SKS. */
  points: number;
}

export interface GpaResult {
  /** Only courses marked selesai. */
  actual: Gpa;
  /** All courses, running ones at their projected letter. */
  projected: Gpa;
}

/** The letter a course counts with: the official one if set, else the projected score's letter. */
export function courseGrade(
  course: CourseTree,
  settings: GradingSettings = DEFAULT_SETTINGS,
): { letter: string; points: number } {
  const official = course.finalLetterOverride;
  const letter =
    official && letterPoints(official, course.scale) !== undefined
      ? official
      : courseSummary(course, settings).projectedLetter;
  return { letter, points: letterPoints(letter, course.scale) ?? 0 };
}

/**
 * The latest attempt counts: a course is dropped when another course in the list retakes it.
 * Links that loop (two courses each marked as a retake of the other, or a course of itself) cannot
 * both be right, so only the link from the later course to the earlier one is believed.
 */
export const withoutRetaken = (courses: CourseTree[]) => {
  const at = new Map(courses.map((c, i) => [c.id, i]));
  const byId = new Map(courses.map((c) => [c.id, c]));
  const loops = (c: CourseTree) => {
    let next = c;
    for (let steps = 0; steps <= courses.length; steps++) {
      const target = next.isRetakeOf ? byId.get(next.isRetakeOf) : undefined;
      if (!target) return false;
      if (target.id === c.id) return true;
      next = target;
    }
    return false;
  };
  const retaken = new Set(
    courses
      .filter((c) => c.isRetakeOf && c.isRetakeOf !== c.id)
      .filter((c) => !loops(c) || at.get(c.id)! > (at.get(c.isRetakeOf!) ?? -1))
      .map((c) => c.isRetakeOf),
  );
  return courses.filter((c) => !retaken.has(c.id));
};

function gpa(courses: CourseTree[], settings: GradingSettings): GpaResult {
  const grade = (list: CourseTree[]): Gpa => {
    const kept = withoutRetaken(list);
    const sks = kept.reduce((sum, c) => sum + c.sks, 0);
    const points = kept.reduce((sum, c) => sum + courseGrade(c, settings).points * c.sks, 0);
    return { value: sks > 0 ? points / sks : null, sks, points };
  };
  return {
    actual: grade(courses.filter((c) => c.status === 'selesai')),
    projected: grade(courses),
  };
}

export const ips = (semester: SemesterTree, settings: GradingSettings = DEFAULT_SETTINGS) =>
  gpa(semester.courses, settings);

export const ipk = (semesters: SemesterTree[], settings: GradingSettings = DEFAULT_SETTINGS) =>
  gpa(
    semesters.flatMap((s) => s.courses),
    settings,
  );
