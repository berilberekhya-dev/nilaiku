import { describe, expect, it } from 'vitest';
import { courseSummary } from '../course';
import { ipk } from '../gpa';
import { cloneScale, PRESET_ITB } from '../presets';
import { reachCutoff } from '../scale';
import { suggestTargets } from '../suggest';
import { simulate } from '../simulate';
import { requiredScores } from '../target';
import { comp, course, item, semester } from './fixtures';

// Second review (grade math). Each case is a concrete input the first version got wrong.

describe('"drop lowest" while it is still pending', () => {
  // one bad early quiz, the last one still to come: 100 there drops the 0 and makes the course 100
  const kuis = () =>
    course({
      components: [comp('Kuis', 'kuis', 100, [item('K1', 0), item('K2', null)], { dropLowest: 1 })],
    });

  it('counts the drop in the best possible score', () => {
    expect(courseSummary(kuis()).max).toBeCloseTo(100);
  });

  it('does not call a reachable letter impossible, and asks for what is really needed', () => {
    const c = kuis();
    const lastQuiz = c.components[0]!.items[1]!.id;
    expect(simulate(c, { [lastQuiz]: 100 }).projectedLetter).toBe('A'); // what really happens
    const req = requiredScores(c, 'A');
    expect(req.status).toBe('reachable');
    expect(req.evenScore).toBeCloseTo(80); // 80 on the last quiz is enough, the 0 is dropped
    expect(req.evenDisplay).toBe(80);
    expect(suggestTargets(c).tiers.find((t) => t.letter === 'A')!.tier).not.toBe('mustahil');
  });

  it('typing the shown score on every open item reaches the letter (random courses with drops and rounding)', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 600; n++) {
      const rounding = (['none', 'decimals2', 'integer'] as const)[Math.floor(rnd() * 3)]!;
      const comps = Array.from({ length: 1 + Math.floor(rnd() * 3) }, (_, ci) =>
        comp(
          `c${ci}`,
          'kuis',
          10 + Math.floor(rnd() * 50),
          Array.from({ length: 1 + Math.floor(rnd() * 4) }, (_, ii) =>
            item(`i${ci}${ii}`, rnd() < 0.5 ? null : Math.round(rnd() * 100), {
              max: rnd() < 0.2 ? 20 : 100,
            }),
          ),
          { dropLowest: Math.floor(rnd() * 3) },
        ),
      );
      const c = course({ scale: { ...cloneScale(PRESET_ITB), rounding }, components: comps });
      for (const band of c.scale.bands) {
        const req = requiredScores(c, band.letter);
        if (req.status !== 'reachable') continue;
        const plan = Object.fromEntries(req.perItem.map((p) => [p.itemId, p.evenRaw]));
        // at least the letter (typing the shown scores may land in a higher one)
        expect(
          simulate(c, plan).projected,
          `${band.letter} ${rounding} #${n}`,
        ).toBeGreaterThanOrEqual(reachCutoff(band.min, rounding) - 1e-6);
      }
    }
  });
});

describe('rounding and the score that is needed', () => {
  const integer = { ...cloneScale(PRESET_ITB), rounding: 'integer' as const };

  it('integer: 79.6 shows as an A, so A is reachable at 79.6 and was never "impossible"', () => {
    const c = course({
      scale: integer,
      components: [
        comp('UTS', 'uts', 70, [item('UTS', 99.4285714)]),
        comp('UAS', 'uas', 10, [item('UAS', null)]),
        comp('Tugas', 'tugas', 20, [item('T', 0)]),
      ],
    });
    const best = simulate(c, { [c.components[1]!.items[0]!.id]: 100 });
    expect(best.projectedLetter).toBe('A');
    expect(requiredScores(c, 'A').status).toBe('reachable');
  });

  it('integer: 79.5 is already an A, so A is secured and the tier is aman', () => {
    const c = course({
      scale: integer,
      components: [
        comp('UTS', 'uts', 80, [item('UTS', 99.375)]),
        comp('UAS', 'uas', 20, [item('UAS', null)]),
      ],
    });
    expect(requiredScores(c, 'A').status).toBe('secured');
    expect(suggestTargets(c).tiers.find((t) => t.letter === 'A')!.tier).toBe('aman');
  });

  it('no rounding: the cut-off is exact', () => {
    const c = course({
      scale: { ...cloneScale(PRESET_ITB), rounding: 'none' },
      components: [
        comp('UTS', 'uts', 80, [item('UTS', 99.375)]),
        comp('UAS', 'uas', 20, [item('UAS', null)]),
      ],
    });
    expect(requiredScores(c, 'A').status).toBe('reachable'); // 79.5 is not 80 here
  });
});

describe('the score typed in an item that is not out of 100', () => {
  it('the shown raw score never falls below the cut-off, whatever the max score', () => {
    // r is 66.99, the item is out of 1.3: 0.87 would be 66.92 percent, so it has to say 0.88
    const c = course({
      components: [comp('Kuis', 'kuis', 100, [item('K1', 93.01), item('K2', null, { max: 1.3 })])],
    });
    const req = requiredScores(c, 'A');
    const p = req.perItem[0]!;
    expect(p.evenRaw).toBeGreaterThanOrEqual(0.88);
    expect(simulate(c, { [p.itemId]: p.evenRaw }).projectedLetter).toBe('A');
  });
});

describe('two courses marked as retakes of each other', () => {
  const done = (id: string, sks: number, letter: string, retakeOf?: string) =>
    course({ id, sks, status: 'selesai', finalLetterOverride: letter, isRetakeOf: retakeOf });

  it('count once, the later attempt, instead of both disappearing', () => {
    const a = done('A', 4, 'C', 'B'); // semester 1
    const b = done('B', 4, 'A', 'A'); // semester 2
    const other = done('O', 2, 'B');
    const r = ipk([semester('S1', [a, other]), semester('S2', [b])]);
    expect(r.actual.sks).toBe(6);
    expect(r.actual.points).toBeCloseTo(4 * 4 + 3 * 2); // B's A (4 SKS) and the other course
  });

  it('a course that is a retake of itself still counts', () => {
    const loop = done('L', 3, 'AB', 'L');
    expect(ipk([semester('S', [loop])]).actual.sks).toBe(3);
  });

  it('an ordinary retake still replaces the older attempt', () => {
    const old = done('X', 4, 'C');
    const again = done('Y', 4, 'A', 'X');
    expect(ipk([semester('S1', [old]), semester('S2', [again])]).actual.sks).toBe(4);
  });
});
