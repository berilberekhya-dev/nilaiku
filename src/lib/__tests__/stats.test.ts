import { describe, expect, it } from 'vitest';
import { course, kimia, semester, series } from '@/lib/grading/__tests__/fixtures';
import { courseStats, semesterStats } from '../stats';

const tc2 = (target?: string) =>
  kimia(
    { ...series('Kuis', [60, 55, 65, 50]), ...series('TH', [70, 65, 75, 70]) },
    { targetGrade: target },
  );

describe('courseStats', () => {
  it('gives the summary and, when a target is set, how realistic that target is', () => {
    const stats = courseStats(tc2('AB'));
    expect(stats.summary.projectedLetter).toBe('BC');
    expect(stats.target).toEqual({ letter: 'AB', tier: 'tryhard' });
  });

  it('has no target info without a target, or when the letter is no longer in the scale', () => {
    expect(courseStats(tc2()).target).toBeUndefined();
    expect(courseStats(tc2('A+')).target).toBeUndefined();
  });
});

describe('semesterStats', () => {
  const done = (name: string, sks: number, letter: string, retakeOf?: string) =>
    course({
      name,
      sks,
      finalLetterOverride: letter,
      status: 'selesai',
      isRetakeOf: retakeOf,
    });

  it('computes IPS per semester and the IPK over all of them', () => {
    const kalkulus = done('Kalkulus', 4, 'BC');
    const s1 = semester('S1', [
      done('Kimia', 3, 'A'),
      done('Biologi', 3, 'B'),
      kalkulus,
      done('Indo', 2, 'AB'),
    ]);
    const s2 = semester('S2', [done('Kalkulus', 4, 'A', kalkulus.id), done('Lain', 14, 'B')]);
    const stats = semesterStats([s1, s2]);
    expect(stats.perSemester[s1.id]!.actual.value).toBeCloseTo(3.1667, 4);
    expect(stats.perSemester[s2.id]!.actual.sks).toBe(18);
    // the retake replaces the old Kalkulus: (38 - 10 + 16 + 42) / (12 - 4 + 18)
    expect(stats.ipk.actual.points).toBe(86);
    expect(stats.ipk.actual.sks).toBe(26);
  });

  it('is empty without semesters', () => {
    const stats = semesterStats([]);
    expect(stats.ipk.actual.value).toBeNull();
    expect(stats.perSemester).toEqual({});
  });
});
