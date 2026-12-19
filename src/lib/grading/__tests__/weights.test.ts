import { describe, expect, it } from 'vitest';
import { effectiveWeights, normalizeScore, weigh, weightTotal } from '../weights';
import type { CourseTree } from '../types';
import { comp, course, item, kimia, series } from './fixtures';

// A course totals 100, so a component under test gets a filler partner for the rest.
const filler = (weight: number) => comp('Filler', 'lainnya', weight, [item('Filler', null)]);

const weightsByName = (c: CourseTree) => {
  const w = effectiveWeights(c);
  return Object.fromEntries(c.components.flatMap((k) => k.items.map((i) => [i.name, w[i.id]])));
};

describe('normalizeScore', () => {
  it('turns a score into a 0-100 percentage of its own max', () => {
    expect(normalizeScore(item('Kuis 1', 17, { max: 20 }))).toBe(85);
  });
  it('TC4: 18 of 20 is 90', () => {
    expect(normalizeScore(item('Kuis 1', 18, { max: 20 }))).toBe(90);
  });
  it('is null while the item has no score', () => {
    expect(normalizeScore(item('Kuis 1', null))).toBeNull();
  });
  it('TC14: clamps a score above max to 100 and a negative one to 0', () => {
    expect(normalizeScore(item('Kuis 1', 105))).toBe(100);
    expect(normalizeScore(item('Kuis 1', -3))).toBe(0);
  });
  it('treats a max of 0 as 0 instead of dividing by zero', () => {
    expect(normalizeScore(item('Kuis 1', 5, { max: 0 }))).toBe(0);
  });
});

describe('weightTotal', () => {
  it('adds up the component weights', () => {
    expect(weightTotal(kimia().components)).toBe(100);
    expect(weightTotal([])).toBe(0);
  });
});

describe('effectiveWeights', () => {
  it('splits an equal component evenly among its items', () => {
    const w = weightsByName(kimia());
    expect(w['Kuis 1']).toBeCloseTo(5);
    expect(w['TH 3']).toBeCloseTo(3.75);
    expect(w['Laporan 2']).toBeCloseTo(5);
  });

  it('TC3: custom 70/30 item weights inside UTS (25%) give 17.5 and 7.5', () => {
    const w = weightsByName(kimia({ 'UTS Tulis': 80 }));
    expect(w['UTS Tulis']).toBeCloseTo(17.5);
    expect(w['UTS Praktikum']).toBeCloseTo(7.5);
  });

  it('TC4: Kuis 1 scored 18 of 20 still carries 5% of the course', () => {
    const c = kimia();
    c.components[0]!.items[0]!.maxScore = 20;
    c.components[0]!.items[0]!.score = 18;
    expect(weightsByName(c)['Kuis 1']).toBeCloseTo(5);
  });

  it('TC5: components adding up to 90 are scaled so the course still totals 100', () => {
    const c = course({
      components: [
        comp('A', 'kuis', 50, [item('A1', 100), item('A2', 100)]),
        comp('B', 'uts', 40, [item('B1', 100)]),
      ],
    });
    expect(weightTotal(c.components)).toBe(90);
    const w = effectiveWeights(c);
    expect(Object.values(w).reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    expect(weightsByName(c)['B1']).toBeCloseTo((40 / 90) * 100);
  });

  it('gives every item weight 0 when the components add up to 0 (no NaN)', () => {
    const c = course({ components: [comp('A', 'kuis', 0, [item('A1', 90)])] });
    expect(weightsByName(c)['A1']).toBe(0);
  });

  it('uses custom weights as shares, and treats a missing one as 0', () => {
    const c = course({
      components: [
        comp(
          'Proyek',
          'proyek',
          40,
          [
            item('P1', null, { customWeight: 30 }),
            item('P2', null, { customWeight: 10 }),
            item('P3', null),
          ],
          { itemWeighting: 'custom' },
        ),
        filler(60),
      ],
    });
    const w = weightsByName(c);
    expect(w['P1']).toBeCloseTo(30);
    expect(w['P2']).toBeCloseTo(10);
    expect(w['P3']).toBe(0);
  });

  it('falls back to equal shares when every custom weight is 0', () => {
    const c = course({
      components: [
        comp('Proyek', 'proyek', 40, [item('P1', null), item('P2', null)], {
          itemWeighting: 'custom',
        }),
        filler(60),
      ],
    });
    expect(weightsByName(c)).toEqual({ P1: 20, P2: 20, Filler: 60 });
  });

  it('a component without items allocates nothing', () => {
    const c = course({
      components: [comp('Kuis', 'kuis', 50, []), comp('UAS', 'uas', 50, [item('UAS', null)])],
    });
    expect(Object.values(effectiveWeights(c))).toEqual([(50 / 100) * 100]);
  });
});

describe('drop lowest', () => {
  const kuis = (scores: (number | null)[], dropLowest = 1) =>
    course({
      components: [
        comp(
          'Kuis',
          'kuis',
          20,
          scores.map((s, i) => item(`Kuis ${i + 1}`, s)),
          { dropLowest },
        ),
        filler(80),
      ],
    });

  it('TC12: with every item graded, the lowest is dropped and the rest share the weight', () => {
    const w = weightsByName(kuis([80, 70, 90, 60]));
    expect(w['Kuis 4']).toBe(0);
    expect(w['Kuis 1']).toBeCloseTo(20 / 3);
    expect(w['Kuis 2']).toBeCloseTo(20 / 3);
    expect(w['Kuis 3']).toBeCloseTo(20 / 3);
  });

  it('TC12b: with an item still ungraded nothing is dropped yet and the hint flag is on', () => {
    const c = kuis([80, 70, 90, null]);
    const w = weightsByName(c);
    expect(Object.values(w)).toEqual([5, 5, 5, 5, 80]);
    expect(weigh(c).components[0]!.dropPending).toBe(true);
  });

  it('has no hint flag once the drop applies, or when nothing is dropped', () => {
    expect(weigh(kuis([80, 70, 90, 60])).components[0]!.dropPending).toBe(false);
    expect(weigh(kuis([80, 70, 90, null], 0)).components[0]!.dropPending).toBe(false);
  });

  it('never drops every item', () => {
    const w = weightsByName(kuis([80, 70], 5));
    expect(w['Kuis 1']).toBeCloseTo(20); // the highest one stays and takes the whole weight
    expect(w['Kuis 2']).toBe(0);
  });

  it('re-shares custom weights among the items that stay', () => {
    const c = course({
      components: [
        comp(
          'Tugas',
          'tugas',
          30,
          [
            item('T1', 50, { customWeight: 50 }),
            item('T2', 90, { customWeight: 30 }),
            item('T3', 80, { customWeight: 20 }),
          ],
          { itemWeighting: 'custom', dropLowest: 1 },
        ),
        filler(70),
      ],
    });
    const w = weightsByName(c);
    expect(w['T1']).toBe(0);
    expect(w['T2']).toBeCloseTo(18);
    expect(w['T3']).toBeCloseTo(12);
  });

  it('exposes shares and normalized scores per item for the course math', () => {
    const c = kimia({ ...series('Kuis', [80, 70, 90, 60]) });
    const kuis = weigh(c).components[0]!;
    expect(kuis.items.map((i) => i.p)).toEqual([80, 70, 90, 60]);
    expect(kuis.items.every((i) => i.share === 1)).toBe(true);
  });
});
