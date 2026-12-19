import { describe, expect, it } from 'vitest';
import { formatDay, greeting } from '../dates';

const at = (hour: number) => new Date(2026, 0, 1, hour, 30);

describe('greeting', () => {
  it.each([
    [4, 'pagi'],
    [10, 'pagi'],
    [11, 'siang'],
    [14, 'siang'],
    [15, 'sore'],
    [17, 'sore'],
    [18, 'malam'],
    [23, 'malam'],
    [0, 'malam'],
    [3, 'malam'],
  ])('at %d:30 it is %s', (hour, part) => {
    expect(greeting(at(hour))).toBe(part);
  });
});

describe('formatDay', () => {
  it('writes a due date with Indonesian day and month names', () => {
    expect(formatDay('2026-10-20')).toBe('Sel, 20 Okt');
  });
});
