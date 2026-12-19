import { describe, expect, it } from 'vitest';
import { courseSummary } from '../course';
import { simulate } from '../simulate';
import { comp, course, item, kimia, series } from './fixtures';

const tc2 = () => kimia({ ...series('Kuis', [60, 55, 65, 50]), ...series('TH', [70, 65, 75, 70]) });
const idOf = (c: ReturnType<typeof kimia>, name: string) =>
  c.components.flatMap((k) => k.items).find((i) => i.name === name)!.id;

describe('simulate', () => {
  it('TC15: planned scores count like real ones, the real summary does not change', () => {
    const c = tc2();
    const planned = { [idOf(c, 'UTS Tulis')]: 90, [idOf(c, 'UTS Praktikum')]: 85 };
    const sim = simulate(c, planned);
    expect(sim.secured).toBeCloseTo(44.125);
    expect(sim.projected).toBeCloseTo(73.54, 2);
    expect(sim.projectedLetter).toBe('AB');

    const real = courseSummary(c);
    expect(real.secured).toBeCloseTo(22);
    expect(real.projectedLetter).toBe('BC');
    expect(c.components[2]!.items[0]!.score).toBeNull(); // the course itself is untouched
  });

  it('with nothing planned it equals the real summary', () => {
    const c = tc2();
    expect(simulate(c, {})).toEqual(courseSummary(c));
  });

  it('planned values are in the item own scale', () => {
    const c = course({
      components: [
        comp('A', 'uts', 100, [item('A1', null, { max: 20 }), item('A2', 10, { max: 20 })]),
      ],
    });
    const sim = simulate(c, { [idOf(c, 'A1')]: 15 });
    expect(sim.secured).toBeCloseTo((75 + 50) / 2); // 75% and 50%, each worth 50 points
  });

  it('a planned score never overrides a real one', () => {
    const c = tc2();
    const planned = { [idOf(c, 'Kuis 1')]: 100 };
    expect(simulate(c, planned).secured).toBeCloseTo(22);
  });

  it('ignores planned scores for items that are not in the course', () => {
    const c = tc2();
    expect(simulate(c, { nope: 100 }).secured).toBeCloseTo(22);
  });
});
