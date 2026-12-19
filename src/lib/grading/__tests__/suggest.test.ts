import { describe, expect, it } from 'vitest';
import { suggestTargets } from '../suggest';
import { comp, course, item, kimia, series } from './fixtures';

const tc1 = () => kimia({ ...series('Kuis', [80, 70, 90, 60]), ...series('TH', [85, 90, 80, 85]) });
const tc2 = () => kimia({ ...series('Kuis', [60, 55, 65, 50]), ...series('TH', [70, 65, 75, 70]) });

const row = (s: ReturnType<typeof suggestTargets>, letter: string) =>
  s.tiers.find((t) => t.letter === letter)!;

describe('suggestTargets', () => {
  it('TC1: a strong start makes A realistic, with nothing above to challenge', () => {
    const s = suggestTargets(tc1());
    expect(row(s, 'A').tier).toBe('realistis');
    expect(row(s, 'A').r).toBeCloseTo(80.38, 2);
    expect(row(s, 'A').gap).toBeCloseTo(1.1, 1);
    expect(s.recommended).toBe('A');
    expect(s.challenge).toBeNull();
  });

  it('TC2: B is realistic, AB is the try-hard challenge', () => {
    const s = suggestTargets(tc2());
    expect(row(s, 'A').tier).toBe('tryhard');
    expect(row(s, 'A').r).toBeCloseTo(89.23, 2);
    expect(row(s, 'AB').tier).toBe('tryhard');
    expect(row(s, 'AB').gap).toBeCloseTo(15.6, 1);
    expect(row(s, 'B').tier).toBe('realistis');
    expect(row(s, 'B').gap).toBeCloseTo(3.3, 1);
    expect(row(s, 'BC').tier).toBe('realistis');
    expect(row(s, 'BC').r).toBeCloseTo(58.46, 2);
    expect(s.recommended).toBe('B');
    expect(s.challenge).toEqual({ letter: 'AB', tier: 'tryhard' });
  });

  it('lists the letters in scale order, highest first', () => {
    expect(suggestTargets(tc2()).tiers.map((t) => t.letter)).toEqual([
      'A',
      'AB',
      'B',
      'BC',
      'C',
      'D',
      'E',
    ]);
  });

  it('TC7: points already locked in make the letter safe, so there is no challenge', () => {
    const c = course({
      components: [
        comp('A', 'uts', 85, [item('A1', 82, { max: 85 })]),
        comp('B', 'uas', 15, [item('B1', null)]),
      ],
    });
    const s = suggestTargets(c);
    expect(row(s, 'A').tier).toBe('aman');
    expect(s.recommended).toBe('A');
    expect(s.challenge).toBeNull();
  });

  it('TC11: with nothing graded the default pace is used and A (gap exactly 5) is realistic', () => {
    const s = suggestTargets(kimia());
    expect(row(s, 'A').r).toBeCloseTo(80);
    expect(row(s, 'A').gap).toBeCloseTo(5);
    expect(row(s, 'A').tier).toBe('realistis');
    expect(s.recommended).toBe('A');
  });

  it('TC16: needing more than 95 is at least try hard even when the gap is small', () => {
    const c = course({
      components: [
        comp('A', 'uts', 60, [item('A1', 85)]),
        comp('B', 'uas', 40, [item('B1', null)]),
      ],
    });
    c.scale = {
      presetId: 'custom',
      rounding: 'decimals2',
      bands: [
        { letter: 'S', min: 90, points: 4 },
        { letter: 'E', min: 0, points: 0 },
      ],
    };
    const s = suggestTargets(c);
    expect(row(s, 'S').r).toBeCloseTo(97.5);
    expect(row(s, 'S').gap).toBeCloseTo(12.5);
    expect(row(s, 'S').tier).toBe('tryhard');
  });

  it('a gap between the two margins is "usaha"', () => {
    const c = course({
      components: [
        comp('A', 'uts', 50, [item('A1', 70)]),
        comp('B', 'uas', 50, [item('B1', null)]),
      ],
    });
    // pace 70; B (65) needs 60 -> realistic; AB (73) needs 76 -> gap 6 -> usaha
    const s = suggestTargets(c);
    expect(row(s, 'AB').tier).toBe('usaha');
    expect(row(s, 'B').tier).toBe('realistis');
    expect(s.recommended).toBe('B');
    expect(s.challenge).toEqual({ letter: 'AB', tier: 'usaha' });
  });

  it('follows the margins from the settings', () => {
    const s = suggestTargets(tc2(), { defaultPace: 75, realisticMargin: 20, effortMargin: 30 });
    expect(row(s, 'AB').tier).toBe('realistis');
    expect(s.recommended).toBe('AB');
    expect(row(s, 'A').tier).toBe('usaha');
    expect(s.challenge).toEqual({ letter: 'A', tier: 'usaha' });
  });

  it('marks letters above what is still possible as mustahil', () => {
    const c = course({
      components: [
        comp('A', 'uts', 80, [item('A1', 12.5)]),
        comp('B', 'uas', 20, [item('B1', null)]),
      ],
    });
    const s = suggestTargets(c);
    expect(row(s, 'A').tier).toBe('mustahil');
    expect(row(s, 'D').tier).toBe('mustahil');
    expect(s.recommended).toBe('E');
    expect(s.challenge).toBeNull();
  });

  it('a finished course is aman up to its final letter and mustahil above it', () => {
    const c = course({ components: [comp('Total', 'lainnya', 100, [item('Semua', 81.4)])] });
    const s = suggestTargets(c);
    expect(row(s, 'A').tier).toBe('aman');
    expect(row(s, 'A').r).toBeNull();
    expect(s.recommended).toBe('A');
    const low = course({ components: [comp('Total', 'lainnya', 100, [item('Semua', 66)])] });
    const sl = suggestTargets(low);
    expect(row(sl, 'AB').tier).toBe('mustahil');
    expect(sl.recommended).toBe('B');
    expect(sl.challenge).toBeNull();
  });

  it('has no recommendation when no letter is safe or realistic', () => {
    const c = course({ components: [comp('A', 'uts', 100, [item('A1', null)])] });
    c.scale = {
      presetId: 'custom',
      rounding: 'none',
      bands: [{ letter: 'A', min: 90, points: 4 }],
    };
    const s = suggestTargets(c);
    expect(s.recommended).toBeNull();
    expect(s.challenge).toBeNull();
  });
});
