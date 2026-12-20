import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { analyze, courseSummary, finalAtUniform } from '../course';
import { ips } from '../gpa';
import { PRESET_ITB } from '../presets';
import { letterPoints, toLetter } from '../scale';
import { requiredScores } from '../target';
import { effectiveWeights } from '../weights';
import { comp, course, item, semester } from './fixtures';

// Random but valid courses: 1-5 components, 1-5 items each, any mix of graded and open items.
const itemSpec = fc.record({
  fraction: fc.option(fc.double({ min: 0, max: 1, noNaN: true }), { nil: null }),
  max: fc.integer({ min: 1, max: 100 }),
  custom: fc.integer({ min: 0, max: 100 }),
});
const componentSpec = fc.record({
  weight: fc.integer({ min: 1, max: 60 }),
  custom: fc.boolean(),
  drop: fc.integer({ min: 0, max: 2 }),
  items: fc.array(itemSpec, { minLength: 1, maxLength: 5 }),
});
const courseArb = fc.array(componentSpec, { minLength: 1, maxLength: 5 }).map((specs) =>
  course({
    components: specs.map((c, ci) =>
      comp(
        `C${ci}`,
        'kuis',
        c.weight,
        c.items.map((i, ii) =>
          item(`I${ci}.${ii}`, i.fraction === null ? null : i.fraction * i.max, {
            max: i.max,
            customWeight: i.custom,
          }),
        ),
        { itemWeighting: c.custom ? 'custom' : 'equal', dropLowest: c.drop },
      ),
    ),
  }),
);

const EPS = 1e-6;
const letters = PRESET_ITB.bands.map((b) => b.letter);

describe('properties', () => {
  it('secured <= projected <= max, and the course never exceeds 100', () => {
    fc.assert(
      fc.property(courseArb, (c) => {
        const s = courseSummary(c);
        expect(s.secured).toBeGreaterThanOrEqual(-EPS);
        expect(s.projected).toBeGreaterThanOrEqual(s.secured - EPS);
        expect(s.max).toBeGreaterThanOrEqual(s.projected - EPS);
        expect(s.max).toBeLessThanOrEqual(100 + EPS);
      }),
      { numRuns: 300 },
    );
  });

  it('effective weights add up to 100 when every component has items', () => {
    fc.assert(
      fc.property(courseArb, (c) => {
        const total = Object.values(effectiveWeights(c)).reduce((a, b) => a + b, 0);
        expect(total).toBeCloseTo(100, 6);
      }),
    );
  });

  it('the required scores always reach the target cut-off', () => {
    fc.assert(
      fc.property(courseArb, fc.constantFrom(...letters), (c, letter) => {
        const { summary, remaining } = analyze(c);
        const r = requiredScores(c, letter);
        const cutoff = r.cutoff!;
        if (r.status === 'reachable' && summary.components.some((x) => x.dropPending)) {
          // a drop that is still pending is applied when the last item comes in: trying the even
          // score on every open item reaches the cut-off
          expect(finalAtUniform(c, r.evenScore!)).toBeGreaterThanOrEqual(cutoff - 0.01);
        } else if (r.status === 'reachable') {
          // the even score lands exactly on the cut-off ...
          expect(summary.secured + (summary.remainingWeight * r.evenScore!) / 100).toBeCloseTo(
            cutoff,
            2,
          );
          // ... and the by-strength targets are never short of it
          const w = new Map(remaining.map((x) => [x.item.id, x.w]));
          const reached = r.perItem.reduce(
            (sum, p) => sum + (w.get(p.itemId)! * p.target) / 100,
            0,
          );
          expect(summary.secured + reached).toBeGreaterThanOrEqual(cutoff - 0.01);
        } else if (r.status === 'secured') {
          expect(summary.secured).toBeGreaterThanOrEqual(cutoff - EPS);
        } else if (r.status === 'unreachable') {
          expect(summary.max).toBeLessThan(cutoff + EPS);
        } else {
          expect(r.status).toBe('complete');
          expect(summary.status).not.toBe('running');
        }
      }),
      { numRuns: 300 },
    );
  });

  it('a higher score never earns a lower letter', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 100, noNaN: true }),
        fc.double({ min: 0, max: 100, noNaN: true }),
        (a, b) => {
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          const pts = (s: number) => letterPoints(toLetter(s, PRESET_ITB), PRESET_ITB)!;
          expect(pts(hi)).toBeGreaterThanOrEqual(pts(lo));
        },
      ),
    );
  });

  it('IPS is always between 0 and 4', () => {
    const courseGrades = fc.array(
      fc.record({ sks: fc.integer({ min: 1, max: 6 }), letter: fc.constantFrom(...letters) }),
      { minLength: 1, maxLength: 8 },
    );
    fc.assert(
      fc.property(courseGrades, (specs) => {
        const sem = semester(
          'S',
          specs.map((s, i) =>
            course({ name: `K${i}`, sks: s.sks, finalLetterOverride: s.letter, status: 'selesai' }),
          ),
        );
        const v = ips(sem).actual.value!;
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(4);
      }),
    );
  });
});
