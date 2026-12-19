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

/** The latest attempt counts: a course is dropped when another course in the list retakes it. */
export const withoutRetaken = (courses: CourseTree[]) => {
  const retaken = new Set(courses.map((c) => c.isRetakeOf).filter(Boolean));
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
