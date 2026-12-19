import type { GradeScale } from '@/db/types';

// Every campus preset lives in this file, so adding a campus is a data change.

/** ITB: the letters and points are fixed, the cut-offs are only defaults (each lecturer sets them). */
export const PRESET_ITB: GradeScale = {
  presetId: 'itb',
  rounding: 'decimals2',
  bands: [
    { letter: 'A', min: 80, points: 4 },
    { letter: 'AB', min: 73, points: 3.5 },
    { letter: 'B', min: 65, points: 3 },
    { letter: 'BC', min: 60, points: 2.5 },
    { letter: 'C', min: 50, points: 2 },
    { letter: 'D', min: 40, points: 1 },
    { letter: 'E', min: 0, points: 0 },
  ],
};

/** UGM style, from "Academic grading in Indonesia". */
export const PRESET_UGM: GradeScale = {
  presetId: 'ugm',
  rounding: 'decimals2',
  bands: [
    { letter: 'A', min: 80, points: 4 },
    { letter: 'A-', min: 77.5, points: 3.75 },
    { letter: 'B+', min: 72.5, points: 3.25 },
    { letter: 'B', min: 70, points: 3 },
    { letter: 'B-', min: 67.5, points: 2.75 },
    { letter: 'C+', min: 62.5, points: 2.25 },
    { letter: 'C', min: 60, points: 2 },
    { letter: 'D', min: 50, points: 1 },
    { letter: 'E', min: 0, points: 0 },
  ],
};

export const PRESETS: Record<string, GradeScale> = {
  itb: PRESET_ITB,
  ugm: PRESET_UGM,
};

/** A fresh copy, so editing a course's scale never touches the preset or the profile default. */
export const cloneScale = (scale: GradeScale): GradeScale => structuredClone(scale);

const sameScale = (a: GradeScale, b: GradeScale) =>
  a.rounding === b.rounding &&
  a.bands.length === b.bands.length &&
  a.bands.every((x, i) => {
    const y = b.bands[i]!;
    return x.letter === y.letter && x.min === y.min && x.points === y.points;
  });

/** 'itb' or 'ugm' when the scale equals that preset exactly, otherwise 'custom'. */
export const detectPreset = (scale: GradeScale): string =>
  Object.entries(PRESETS).find(([, preset]) => sameScale(scale, preset))?.[0] ?? 'custom';
