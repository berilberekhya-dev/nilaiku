import { describe, expect, it } from 'vitest';
import type { GradeScale } from '@/db/types';
import { cloneScale, detectPreset, PRESET_ITB, PRESET_UGM } from '../presets';
import { letterPoints, roundScore, toLetter, validateScale } from '../scale';

const withRounding = (rounding: GradeScale['rounding']): GradeScale => ({
  ...PRESET_ITB,
  rounding,
});

describe('presets', () => {
  it('ITB has the plan cut-offs and points', () => {
    expect(PRESET_ITB.bands.map((b) => [b.letter, b.min, b.points])).toEqual([
      ['A', 80, 4],
      ['AB', 73, 3.5],
      ['B', 65, 3],
      ['BC', 60, 2.5],
      ['C', 50, 2],
      ['D', 40, 1],
      ['E', 0, 0],
    ]);
    expect(PRESET_ITB.rounding).toBe('decimals2');
  });

  it('UGM has the plan cut-offs and points', () => {
    expect(PRESET_UGM.bands.map((b) => [b.letter, b.min, b.points])).toEqual([
      ['A', 80, 4],
      ['A-', 77.5, 3.75],
      ['B+', 72.5, 3.25],
      ['B', 70, 3],
      ['B-', 67.5, 2.75],
      ['C+', 62.5, 2.25],
      ['C', 60, 2],
      ['D', 50, 1],
      ['E', 0, 0],
    ]);
  });

  it('both presets are valid scales', () => {
    expect(validateScale(PRESET_ITB)).toEqual([]);
    expect(validateScale(PRESET_UGM)).toEqual([]);
  });

  it('cloneScale gives an independent copy', () => {
    const copy = cloneScale(PRESET_ITB);
    copy.bands[0]!.min = 85;
    expect(PRESET_ITB.bands[0]!.min).toBe(80);
  });
});

describe('roundScore', () => {
  it('leaves the score alone for none', () => {
    expect(roundScore(79.994, 'none')).toBe(79.994);
  });
  it('rounds to 2 decimals, half up', () => {
    expect(roundScore(79.994, 'decimals2')).toBe(79.99);
    expect(roundScore(79.995, 'decimals2')).toBe(80);
    expect(roundScore(1.005, 'decimals2')).toBe(1.01);
  });
  it('rounds to a whole number, half up', () => {
    expect(roundScore(79.5, 'integer')).toBe(80);
    expect(roundScore(79.49, 'integer')).toBe(79);
    expect(roundScore(0.5, 'integer')).toBe(1);
  });
});

describe('toLetter', () => {
  it('TC8: boundaries with decimals2', () => {
    const letter = (s: number) => toLetter(s, PRESET_ITB);
    expect(letter(80)).toBe('A');
    expect(letter(79.99)).toBe('AB');
    expect(letter(73)).toBe('AB');
    expect(letter(72.99)).toBe('B');
    expect(letter(0)).toBe('E');
    expect(letter(100)).toBe('A');
  });

  it('TC8b: rounding integer rounds half up before comparing', () => {
    const scale = withRounding('integer');
    expect(toLetter(79.5, scale)).toBe('A');
    expect(toLetter(79.49, scale)).toBe('AB');
  });

  it('absorbs float error just under a cut-off', () => {
    expect(toLetter(79.9999999995, withRounding('none'))).toBe('A');
    expect(toLetter(79.99, withRounding('none'))).toBe('AB');
  });

  it('keeps out-of-range scores inside the scale', () => {
    expect(toLetter(130, PRESET_ITB)).toBe('A');
    expect(toLetter(-5, PRESET_ITB)).toBe('E');
  });

  it('returns an empty letter for a scale without bands instead of crashing', () => {
    expect(toLetter(50, { presetId: 'custom', rounding: 'none', bands: [] })).toBe('');
  });

  it('TC17: a custom scale with an A- band (UGM preset), score 78', () => {
    expect(toLetter(78, PRESET_UGM)).toBe('A-');
    expect(letterPoints('A-', PRESET_UGM)).toBe(3.75);
  });
});

describe('letterPoints', () => {
  it('returns the points of a letter in the scale', () => {
    expect(letterPoints('AB', PRESET_ITB)).toBe(3.5);
    expect(letterPoints('E', PRESET_ITB)).toBe(0);
  });
  it('returns undefined for a letter the scale does not have', () => {
    expect(letterPoints('A-', PRESET_ITB)).toBeUndefined();
  });
});

describe('validateScale', () => {
  const band = (letter: string, min: number, points = 0) => ({ letter, min, points });
  const scale = (bands: GradeScale['bands']): GradeScale => ({
    presetId: 'custom',
    rounding: 'none',
    bands,
  });

  it('accepts a minimal scale', () => {
    expect(validateScale(scale([band('A', 50, 4), band('E', 0)]))).toEqual([]);
  });
  it('needs at least one band', () => {
    expect(validateScale(scale([]))).toContain('no-bands');
  });
  it('rejects blank letters', () => {
    expect(validateScale(scale([band('  ', 50), band('E', 0)]))).toContain('blank-letter');
  });
  it('rejects the same letter twice', () => {
    expect(validateScale(scale([band('A', 50), band('A', 0)]))).toContain('duplicate-letter');
  });
  it('wants cut-offs in descending order', () => {
    expect(validateScale(scale([band('B', 40), band('A', 80), band('E', 0)]))).toContain(
      'not-descending',
    );
    expect(validateScale(scale([band('A', 50), band('B', 50), band('E', 0)]))).toContain(
      'not-descending',
    );
  });
  it('wants the lowest band to start at 0', () => {
    expect(validateScale(scale([band('A', 80), band('E', 10)]))).toContain('lowest-not-zero');
  });
  it('keeps cut-offs between 0 and 100', () => {
    expect(validateScale(scale([band('A', 120), band('E', 0)]))).toContain('min-out-of-range');
    expect(validateScale(scale([band('A', Number.NaN), band('E', 0)]))).toContain(
      'min-out-of-range',
    );
  });
  it('rejects negative or missing points', () => {
    expect(validateScale(scale([band('A', 50, -1), band('E', 0)]))).toContain('points-invalid');
    expect(validateScale(scale([band('A', 50, Number.NaN), band('E', 0)]))).toContain(
      'points-invalid',
    );
  });
});

describe('detectPreset', () => {
  it('recognizes an unchanged preset, whatever its presetId says', () => {
    expect(detectPreset({ ...cloneScale(PRESET_ITB), presetId: 'custom' })).toBe('itb');
    expect(detectPreset(cloneScale(PRESET_UGM))).toBe('ugm');
  });
  it('calls anything else custom: another cut-off, letter, points or rounding', () => {
    const edited = (change: (s: GradeScale) => void) => {
      const s = cloneScale(PRESET_ITB);
      change(s);
      return detectPreset(s);
    };
    expect(edited((s) => (s.bands[0]!.min = 85))).toBe('custom');
    expect(edited((s) => (s.bands[1]!.letter = 'A-'))).toBe('custom');
    expect(edited((s) => (s.bands[2]!.points = 2.9))).toBe('custom');
    expect(edited((s) => (s.rounding = 'integer'))).toBe('custom');
    expect(edited((s) => s.bands.pop())).toBe('custom');
  });
});
