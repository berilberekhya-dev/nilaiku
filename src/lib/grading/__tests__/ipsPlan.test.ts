import { describe, expect, it } from 'vitest';
import { planIps } from '../ipsPlan';
import { comp, course, item, kimia, semester, series } from './fixtures';

/**
 * A 3 SKS course with half of the grade done at `score` and the other half still open.
 * Pace is `score`, so the average needed on the open half for a letter with cut-off c is 2c - score,
 * and the extra effort over her pace (the gap) is 2 * (c - score).
 */
const half = (name: string, score: number, sks = 3) =>
  course({
    name,
    sks,
    components: [
      comp('Tugas', 'tugas', 50, [item('T1', score)]),
      comp('UAS', 'uas', 50, [item('UAS', null)]),
    ],
  });

describe('planIps', () => {
  // X: 79 -> AB (3.5). A needs 81 on the open half: gap 2, realistis.
  // Y: 61 -> BC (2.5). B needs 69: gap 8. Both 3 SKS, so IPS now is 3.00.
  const sem = () => semester('S1', [half('X', 79), half('Y', 61)]);

  it('has nothing to do when the projection already meets the target', () => {
    const plan = planIps(sem(), 3.0);
    expect(plan).toMatchObject({ start: 3, result: 3, reached: true, upgrades: [] });
  });

  it('upgrades the cheapest course first and stops as soon as the target is reached', () => {
    const plan = planIps(sem(), 3.2);
    expect(plan.reached).toBe(true);
    expect(plan.result).toBeCloseTo(3.25, 9);
    expect(plan.upgrades).toEqual([
      {
        courseId: expect.any(String),
        name: 'X',
        sks: 3,
        from: 'AB',
        to: 'A',
        need: 81,
        tier: 'realistis',
      },
    ]);
  });

  it('adds the next course when one upgrade is not enough, cheapest first', () => {
    const plan = planIps(sem(), 3.5);
    expect(plan.reached).toBe(true);
    expect(plan.result).toBeCloseTo(3.5, 9);
    expect(plan.upgrades.map((u) => [u.name, u.from, u.to])).toEqual([
      ['X', 'AB', 'A'],
      ['Y', 'BC', 'B'],
    ]);
  });

  it('joins several steps up the ladder into one line for the course', () => {
    // 4.00 needs Y to climb BC -> B -> AB -> A: 99 on the open half, the last point of reach
    const plan = planIps(sem(), 4);
    expect(plan.reached).toBe(true);
    expect(plan.upgrades.map((u) => [u.name, u.from, u.to, u.need])).toEqual([
      ['X', 'AB', 'A', 81],
      ['Y', 'BC', 'A', 99],
    ]);
    expect(plan.upgrades[1]!.tier).toBe('tryhard');
  });

  it('says it cannot get there and shows how far the possible upgrades reach', () => {
    // Y: 40 -> D. Only B (needs 90) is possible, AB would need 106.
    const plan = planIps(semester('S', [half('X', 79), half('Y', 40)]), 4);
    expect(plan.reached).toBe(false);
    expect(plan.upgrades.map((u) => [u.name, u.to])).toEqual([
      ['X', 'A'],
      ['Y', 'B'],
    ]);
    expect(plan.result).toBeCloseTo(3.5, 9);
    expect(plan.start).toBeCloseTo((3.5 * 3 + 1 * 3) / 6, 9);
  });

  it('never changes a finished course, but it still counts', () => {
    // finished with the official letter C, though one item was never graded: aiming higher is pointless
    const finished = {
      ...half('Selesai', 79),
      status: 'selesai' as const,
      finalLetterOverride: 'C',
    };
    const plan = planIps(semester('S', [finished, half('X', 79)]), 3.5);
    expect(plan.start).toBeCloseTo((2 * 3 + 3.5 * 3) / 6, 9); // 2.75
    expect(plan.upgrades.map((u) => u.name)).toEqual(['X']);
    expect(plan.reached).toBe(false); // best case (2 * 3 + 4 * 3) / 6 = 3.0
    expect(plan.result).toBeCloseTo(3, 9);
  });

  it('leaves out a course with nothing left to grade', () => {
    const allGraded = kimia({
      ...series('Kuis', [80, 80, 80, 80]),
      ...series('TH', [80, 80, 80, 80]),
      'UTS Tulis': 70,
      'UTS Praktikum': 70,
      'UAS Tulis': 70,
      'UAS Praktikum': 70,
      ...series('Laporan', [70, 70, 70]),
    });
    const plan = planIps(semester('S', [allGraded]), 4);
    expect(plan.upgrades).toEqual([]);
    expect(plan.reached).toBe(false);
  });

  it('counts a retaken course only once, as the grade points do', () => {
    const old = { ...half('Kalkulus lama', 40), id: 'old' };
    const again = { ...half('Kalkulus ulang', 79), isRetakeOf: 'old' };
    const plan = planIps(semester('S', [old, again]), 3.4);
    expect(plan.start).toBeCloseTo(3.5, 9);
    expect(plan.reached).toBe(true);
    expect(plan.upgrades).toEqual([]);
  });

  it('has no IPS to talk about before any course exists', () => {
    expect(planIps(semester('Kosong', []), 3.5)).toEqual({
      start: null,
      result: null,
      reached: false,
      upgrades: [],
    });
  });
});
