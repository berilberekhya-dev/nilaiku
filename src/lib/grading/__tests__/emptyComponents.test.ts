import { describe, expect, it } from 'vitest';
import { analyze, courseSummary } from '../course';
import { ips } from '../gpa';
import { requiredScores } from '../target';
import { comp, course, item, semester } from './fixtures';

// A weighted component that has no items yet is not "nothing": it still decides part of the
// grade, it just has not been entered. Review finding: after the first quiz the course used to
// turn "complete" with an E.

/** The standard template's weights, and a student who has only entered one quiz so far. */
const started = () =>
  course({
    components: [
      comp('Kuis', 'kuis', 20, [item('Kuis 1', 85)]),
      comp('Tugas Harian', 'tugas', 15, []),
      comp('UTS', 'uts', 25, []),
      comp('UAS', 'uas', 25, []),
      comp('Praktikum', 'praktikum', 15, []),
    ],
  });

describe('components without items', () => {
  it('keep the course running: the weight that is not entered yet is still open', () => {
    const s = courseSummary(started());
    expect(s.status).toBe('running');
    expect(s.secured).toBeCloseTo(17);
    expect(s.remainingWeight).toBeCloseTo(80);
    expect(s.max).toBeCloseTo(97);
    // at her pace (85) the open 80% is worth 68, so 17 + 68 = 85
    expect(s.projected).toBeCloseTo(85);
    expect(s.projectedLetter).toBe('A');
    expect(s.isEstimate).toBe(false);
  });

  it('show up as open weight in the component numbers', () => {
    const { components } = courseSummary(started());
    expect(components.map((c) => c.remainingWeight)).toEqual([0, 15, 25, 25, 15]);
    expect(components.map((c) => c.gradedWeight)).toEqual([20, 0, 0, 0, 0]);
  });

  it('count when asking what is needed for a letter, like open items do', () => {
    // A needs 80 - 17 = 63 points out of the open 80%: 78.75 on average
    const r = requiredScores(started(), 'A');
    expect(r.status).toBe('reachable');
    expect(r.evenScore).toBeCloseTo(78.75);
    expect(r.evenDisplay).toBe(79);
  });

  it('a course with weights but no items at all projects at the default pace, as an estimate', () => {
    const c = course({ components: [comp('UTS', 'uts', 50, []), comp('UAS', 'uas', 50, [])] });
    const s = courseSummary(c);
    expect(s.status).toBe('empty'); // nothing entered yet: the screens keep their "belum ada nilai" state
    expect(s.isEstimate).toBe(true);
    expect(s.projected).toBeCloseTo(75);
    expect(s.max).toBeCloseTo(100);
  });

  it('are scaled like items when the weights do not add up to 100', () => {
    // 30 + 30 = 60, so each part is worth half the course
    const c = course({
      components: [comp('Kuis', 'kuis', 30, [item('Kuis 1', 80)]), comp('UAS', 'uas', 30, [])],
    });
    const s = courseSummary(c);
    expect(s.secured).toBeCloseTo(40);
    expect(s.remainingWeight).toBeCloseTo(50);
    expect(s.projected).toBeCloseTo(80);
  });

  it('do nothing when they carry no weight', () => {
    const c = course({
      components: [
        comp('Kuis', 'kuis', 100, [item('Kuis 1', 90)]),
        comp('Bonus', 'lainnya', 0, []),
      ],
    });
    expect(courseSummary(c).status).toBe('complete');
  });

  it('are named after the component when a hint points at them', () => {
    const remaining = analyze(started()).remaining;
    expect(remaining.map((r) => r.item.name)).toEqual(['Tugas Harian', 'UTS', 'UAS', 'Praktikum']);
    expect(remaining.map((r) => r.w)).toEqual([15, 25, 25, 15]);
  });

  it('give a course that is not set up an estimated letter in the IPS, not an E', () => {
    const notSetUp = course({
      sks: 3,
      components: [comp('UTS', 'uts', 50, []), comp('UAS', 'uas', 50, [])],
    });
    const finished = course({ sks: 3, status: 'selesai', finalLetterOverride: 'A' });
    // 75 is an AB (3.5), the finished course an A (4): (3.5 x 3 + 4 x 3) / 6
    expect(ips(semester('S', [notSetUp, finished])).projected.value).toBeCloseTo(3.75, 9);
  });
});
