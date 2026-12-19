import { describe, expect, it } from 'vitest';
import { requiredScores, solveDelta } from '../target';
import type { CourseTree } from '../types';
import { comp, course, item, kimia, series } from './fixtures';

const tc1 = () => kimia({ ...series('Kuis', [80, 70, 90, 60]), ...series('TH', [85, 90, 80, 85]) });
const tc2 = () => kimia({ ...series('Kuis', [60, 55, 65, 50]), ...series('TH', [70, 65, 75, 70]) });

/**
 * TC10 course: two remaining items of weight 10 each with paces 70 and 90 (their components
 * average 70 and 90), and everything else graded so that A (80) needs `need` more points.
 */
function tc10(need: number): CourseTree {
  const earned = 80 - need - 7 - 9; // points the 60% component must hold
  return course({
    components: [
      comp('U', 'uts', 20, [item('U1', 70), item('U2', null)]),
      comp('V', 'uas', 20, [item('V1', 90), item('V2', null)]),
      comp('W', 'tugas', 60, [item('W1', earned, { max: 60 })]),
    ],
  });
}

const targetsByName = (c: CourseTree, r: ReturnType<typeof requiredScores>) => {
  const names = new Map(c.components.flatMap((k) => k.items).map((i) => [i.id, i.name]));
  return Object.fromEntries(r.perItem.map((p) => [names.get(p.itemId), p.target]));
};

describe('solveDelta', () => {
  it('TC10: finds the shared shift that hits the points needed', () => {
    const items = [
      { w: 10, pace: 70 },
      { w: 10, pace: 90 },
    ];
    expect(solveDelta(items, 18)).toBeCloseTo(10, 6);
  });
  it('TC10b: stops shifting an item once it reaches 100', () => {
    const items = [
      { w: 10, pace: 70 },
      { w: 10, pace: 90 },
    ];
    expect(solveDelta(items, 19)).toBeCloseTo(20, 6);
  });
  it('needing nothing shifts to the bottom, needing everything stops at the first full score', () => {
    const items = [{ w: 10, pace: 70 }];
    expect(solveDelta(items, 0)).toBeCloseTo(-100, 6);
    expect(solveDelta(items, 10)).toBeCloseTo(30, 6); // 70 + 30 = 100, more shift changes nothing
  });
});

describe('requiredScores', () => {
  it('TC1: A needs 80.38 on every remaining item', () => {
    const r = requiredScores(tc1(), 'A');
    expect(r.status).toBe('reachable');
    expect(r.evenScore).toBeCloseTo(80.38, 2);
    expect(r.evenDisplay).toBe(81);
    expect(r.need).toBeCloseTo(52.25);
  });

  it('TC2: the score needed for each letter, and Rata shows 90 for A', () => {
    const c = tc2();
    const even = (letter: string) => requiredScores(c, letter).evenScore!;
    expect(even('A')).toBeCloseTo(89.23, 2);
    expect(even('AB')).toBeCloseTo(78.46, 2);
    expect(even('B')).toBeCloseTo(66.15, 2);
    expect(even('BC')).toBeCloseTo(58.46, 2);
    const a = requiredScores(c, 'A');
    expect(a.evenDisplay).toBe(90);
    expect(a.perItem).toHaveLength(7);
    expect(a.perItem.every((p) => p.even === 90)).toBe(true);
  });

  it('TC2: equal paces make "by strength" the same as "even"', () => {
    const a = requiredScores(tc2(), 'A');
    expect(a.perItem.every((p) => p.target === 90)).toBe(true);
  });

  it('TC10: by strength gives the stronger item the higher target', () => {
    const c = tc10(18);
    const r = requiredScores(c, 'A');
    expect(r.status).toBe('reachable');
    expect(r.evenScore).toBeCloseTo(90);
    expect(r.perItem.every((p) => p.even === 90)).toBe(true);
    expect(targetsByName(c, r)).toEqual({ U2: 80, V2: 100 });
  });

  it('TC10b: with 19 points to find the targets are 90 and 100', () => {
    const c = tc10(19);
    const r = requiredScores(c, 'A');
    expect(r.evenScore).toBeCloseTo(95);
    expect(targetsByName(c, r)).toEqual({ U2: 90, V2: 100 });
  });

  it('converts targets back to the item own scale (85 of 100 is 17 of 20)', () => {
    const c = course({
      components: [
        comp('A', 'uts', 50, [item('A1', 70)]),
        comp('B', 'uas', 50, [item('B1', null, { max: 20 })]),
      ],
    });
    const r = requiredScores(c, 'B'); // cut-off 65, secured 35, need 30 over 50% -> 60
    expect(r.evenScore).toBeCloseTo(60);
    expect(r.perItem[0]!.maxScore).toBe(20);
    expect(r.perItem[0]!.evenRaw).toBe(12);
    expect(r.perItem[0]!.targetRaw).toBe(12);
    const hard = requiredScores(c, 'AB'); // cut-off 73 -> need 38 -> 76% -> 15.2 of 20
    expect(hard.perItem[0]!.target).toBe(76);
    expect(hard.perItem[0]!.targetRaw).toBe(15.2);
  });

  it('rounds a displayed target up so she is never short', () => {
    const c = course({
      components: [
        comp('A', 'uts', 50, [item('A1', 70)]),
        comp('B', 'uas', 50, [item('B1', null)]),
      ],
    });
    // AB (73): need 38 -> 76 exactly; D (40) is secured. Use cut-off 66.5 via a custom band.
    c.scale = {
      ...c.scale,
      bands: [
        { letter: 'X', min: 66.5, points: 3 },
        { letter: 'E', min: 0, points: 0 },
      ],
    };
    const r = requiredScores(c, 'X'); // need 31.5 over 50 -> 63
    expect(r.evenScore).toBeCloseTo(63);
    c.scale.bands[0]!.min = 66.6; // need 31.6 -> 63.2 -> shown as 64
    const r2 = requiredScores(c, 'X');
    expect(r2.evenScore).toBeCloseTo(63.2);
    expect(r2.evenDisplay).toBe(64);
    expect(r2.perItem[0]!.target).toBe(64);
  });

  it('TC6: when the remaining weight is too small the letter is not reachable', () => {
    const c = course({
      components: [
        comp('A', 'uts', 80, [item('A1', 12.5)]),
        comp('B', 'uas', 20, [item('B1', null)]),
      ],
    });
    const r = requiredScores(c, 'A');
    expect(r.status).toBe('unreachable');
    expect(r.evenScore).toBeCloseTo(350);
    expect(r.bestLetter).toBe('E');
    expect(r.perItem).toEqual([]);
  });

  it('TC7: points already locked in above the cut-off are secured', () => {
    const c = course({
      components: [
        comp('A', 'uts', 85, [item('A1', 82, { max: 85 })]),
        comp('B', 'uas', 15, [item('B1', null)]),
      ],
    });
    const r = requiredScores(c, 'A');
    expect(r.status).toBe('secured');
    expect(r.perItem).toEqual([]);
  });

  it('a cut-off that is exactly reached counts as secured', () => {
    const c = course({
      components: [
        comp('A', 'uts', 80, [item('A1', 100)]),
        comp('B', 'uas', 20, [item('B1', null)]),
      ],
    });
    expect(requiredScores(c, 'A').status).toBe('secured');
  });

  it('a target that needs exactly 100 on everything is still reachable', () => {
    const c = course({
      components: [
        comp('A', 'uts', 50, [item('A1', 60)]),
        comp('B', 'uas', 50, [item('B1', null)]),
      ],
    });
    c.scale.bands[0]!.min = 80; // secured 30, need 50 over 50% -> exactly 100
    const r = requiredScores(c, 'A');
    expect(r.status).toBe('reachable');
    expect(r.evenScore).toBeCloseTo(100);
    expect(r.perItem[0]!.target).toBe(100);
  });

  it('TC13: a finished course just reports its final letter', () => {
    const c = course({ components: [comp('Total', 'lainnya', 100, [item('Semua', 81.4)])] });
    const r = requiredScores(c, 'A');
    expect(r.status).toBe('complete');
    expect(r.bestLetter).toBe('A');
    expect(r.perItem).toEqual([]);
  });

  it('nothing left that carries weight counts as complete', () => {
    const c = course({
      components: [
        comp(
          'Tugas',
          'tugas',
          100,
          [item('T1', null, { customWeight: 0 }), item('T2', 60, { customWeight: 1 })],
          {
            itemWeighting: 'custom',
          },
        ),
      ],
    });
    const r = requiredScores(c, 'A');
    expect(r.status).toBe('complete');
    expect(r.bestLetter).toBe('BC');
  });

  it('does not crash for a letter the course scale no longer has', () => {
    const r = requiredScores(tc1(), 'A+');
    expect(r.status).toBe('unknown-letter');
    expect(r.cutoff).toBeNull();
  });
});
