import { describe, expect, it } from 'vitest';
import { insightOfDay } from '../dayInsight';
import { suggestTargets } from '../grading';
import { comp, course, item, kimia, semester, series } from '../grading/__tests__/fixtures';

const today = new Date(2026, 11, 19, 10, 0); // 19 Dec 2026

/**
 * A 3 SKS course, half done at 79 (Tugas) with the UAS still open. At that pace A needs 81 on
 * the UAS and AB only 67. `due` and `max` are for the UAS.
 */
const half = (
  name: string,
  due: string | undefined,
  o: {
    max?: number;
    targetGrade?: string;
    status?: 'berjalan' | 'selesai';
    score?: number | null;
  } = {},
) =>
  course({
    name,
    targetGrade: o.targetGrade,
    status: o.status,
    components: [
      comp('Tugas', 'tugas', 50, [item('T1', 79)]),
      comp('UAS', 'uas', 50, [item('UAS', o.score ?? null, { dueDate: due, max: o.max })]),
    ],
  });

describe('insightOfDay', () => {
  it('points at the exam that is closest, with the score it needs', () => {
    const sem = semester('S', [half('Kimia', '2026-12-24'), half('Biologi', '2026-12-21')]);
    expect(insightOfDay(sem, today, 'rata')).toEqual({
      kind: 'due-item',
      courseName: 'Biologi',
      itemName: 'UAS',
      days: 2,
      score: 81,
      max: 100,
      letter: 'A',
    });
  });

  it('aims at her own target letter when she set one', () => {
    const sem = semester('S', [half('Kimia', '2026-12-21', { targetGrade: 'AB' })]);
    expect(insightOfDay(sem, today, 'rata')).toMatchObject({ letter: 'AB', score: 67 });
  });

  it('shows the score on the item\u2019s own scale', () => {
    const sem = semester('S', [half('Kimia', '2026-12-21', { max: 50 })]);
    expect(insightOfDay(sem, today, 'rata')).toMatchObject({ score: 40.5, max: 50, letter: 'A' });
  });

  it('skips what cannot be about the next days: graded, past, undated, far away, finished courses', () => {
    const sem = semester('S', [
      half('Sudah dinilai', '2026-12-20', { score: 90 }),
      half('Lewat', '2026-12-18'),
      half('Tanpa tanggal', undefined),
      half('Masih lama', '2027-03-01'),
      half('Selesai', '2026-12-20', { status: 'selesai' }),
    ]);
    const result = insightOfDay(sem, today, 'rata');
    expect(result?.kind).not.toBe('due-item');
  });

  it('counts today as zero days away', () => {
    const sem = semester('S', [half('Kimia', '2026-12-19')]);
    expect(insightOfDay(sem, today, 'rata')).toMatchObject({ days: 0 });
  });

  it('falls back to a hint from the course when nothing has a date', () => {
    const k = kimia({ ...series('Kuis', [80, 82, 85, 81]), ...series('TH', [85, 85, 85, 85]) });
    const result = insightOfDay(semester('S', [k]), today, 'rata');
    expect(result).toEqual({ kind: 'hint', insight: suggestTargets(k).insights[0] });
  });

  it('has nothing to say when there is nothing to say', () => {
    expect(insightOfDay(semester('Kosong', []), today, 'rata')).toBeNull();
    const done = semester('S', [half('Selesai', '2026-12-20', { status: 'selesai' })]);
    expect(insightOfDay(done, today, 'rata')).toBeNull();
  });
});
