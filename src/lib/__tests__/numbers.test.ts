import { describe, expect, it } from 'vitest';
import { formatNumber, parseDecimal } from '../numbers';

describe('parseDecimal', () => {
  it.each([
    ['85,5', 85.5],
    ['85.5', 85.5],
    [' 78 ', 78],
    ['0', 0],
    ['1.234,5', 1234.5],
    ['.5', 0.5],
    ['5.', 5],
    ['+5', 5],
    ['-5', -5],
  ])('reads %j as %d', (text, value) => {
    expect(parseDecimal(text)).toEqual({ ok: true, value });
  });

  it('treats an empty field as "no value"', () => {
    expect(parseDecimal('')).toEqual({ ok: true, value: null });
    expect(parseDecimal('   ')).toEqual({ ok: true, value: null });
  });

  it.each(['abc', '12,3,4', '1.2.3', '1e3', '--5', '5 5', ',', '.'])('rejects %j', (text) => {
    expect(parseDecimal(text)).toEqual({ ok: false });
  });
});

describe('formatNumber', () => {
  it('shows a decimal comma like Indonesians write it', () => {
    expect(formatNumber(85.5)).toBe('85,5');
    expect(formatNumber(1234.5)).toBe('1.234,5');
  });
  it('drops useless decimals and keeps at most two', () => {
    expect(formatNumber(90)).toBe('90');
    expect(formatNumber(62.857142)).toBe('62,86');
  });
});
