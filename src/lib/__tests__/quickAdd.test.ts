import { describe, expect, it } from 'vitest';
import { parseQuickAdd } from '../quickAdd';

// 19 Desember 2026 is a Saturday.
const today = new Date(2026, 11, 19);
const parse = (text: string) => parseQuickAdd(text, today);

describe('parseQuickAdd', () => {
  it('the plan example: date, priority and tag come out of the title', () => {
    expect(parse('Laporan praktikum kimia besok !tinggi #lab')).toEqual({
      title: 'Laporan praktikum kimia',
      dueDate: '2026-12-20',
      priority: 'tinggi',
      tags: ['lab'],
    });
  });

  it.each([
    ['hari ini', '2026-12-19'],
    ['besok', '2026-12-20'],
    ['lusa', '2026-12-21'],
    ['senin', '2026-12-21'],
    ['selasa', '2026-12-22'],
    ['rabu', '2026-12-23'],
    ['kamis', '2026-12-24'],
    ['jumat', '2026-12-25'],
    ['minggu', '2026-12-20'],
  ])('"%s" means %s', (word, date) => {
    expect(parse(`Tugas ${word}`).dueDate).toBe(date);
  });

  it('a weekday that is today means next week', () => {
    expect(parse('Kuis sabtu').dueDate).toBe('2026-12-26');
  });

  it('reads the three priorities', () => {
    expect(parse('A !rendah').priority).toBe('rendah');
    expect(parse('A !sedang').priority).toBe('sedang');
    expect(parse('A !tinggi').priority).toBe('tinggi');
  });

  it('collects several tags in lowercase', () => {
    expect(parse('Baca bab 3 #Lab #kimia').tags).toEqual(['lab', 'kimia']);
  });

  it('ignores capital letters in the keywords', () => {
    expect(parse('Tugas BESOK !Tinggi')).toMatchObject({
      dueDate: '2026-12-20',
      priority: 'tinggi',
    });
  });

  it('keeps words that merely contain a keyword, and unknown ! words', () => {
    expect(parse('Rabunan di lab !penting').title).toBe('Rabunan di lab !penting');
    expect(parse('Rabunan di lab').dueDate).toBeUndefined();
  });

  it('uses only the first date word', () => {
    const r = parse('Kuis besok atau senin');
    expect(r.dueDate).toBe('2026-12-20');
    expect(r.title).toBe('Kuis atau senin');
  });

  it('works anywhere in the sentence and tidies the spaces', () => {
    expect(parse('  besok   kumpul   laporan #lab ').title).toBe('kumpul laporan');
  });

  it('leaves a plain sentence alone', () => {
    expect(parse('Beli buku')).toEqual({ title: 'Beli buku', tags: [] });
  });

  it('gives an empty title when only keywords were typed', () => {
    expect(parse('besok !tinggi').title).toBe('');
  });
});
