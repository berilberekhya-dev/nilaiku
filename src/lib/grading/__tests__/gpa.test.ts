import { describe, expect, it } from 'vitest';
import { courseGrade, ipk, ips } from '../gpa';
import { course, kimia, semester, series } from './fixtures';

const done = (
  name: string,
  sks: number,
  letter: string,
  o: { isRetakeOf?: string; id?: string } = {},
) => course({ name, sks, finalLetterOverride: letter, status: 'selesai', ...o });

// TC9: Kimia 3 SKS A, Biologi Sel 3 SKS B, Kalkulus 4 SKS BC, Bahasa Indonesia 2 SKS AB
const sem1 = () => {
  const kalkulus = done('Kalkulus', 4, 'BC');
  return {
    kalkulus,
    sem: semester('Semester 1', [
      done('Kimia Dasar', 3, 'A'),
      done('Biologi Sel', 3, 'B'),
      kalkulus,
      done('Bahasa Indonesia', 2, 'AB'),
    ]),
  };
};

// TC9b: 18 SKS and 60 points. The 4 SKS "A" course is the Kalkulus retake in TC9c.
const sem2 = (retakeOf?: string) =>
  semester('Semester 2', [
    done('Kalkulus', 4, 'A', { isRetakeOf: retakeOf }), // 16
    done('Fisika', 3, 'B'), // 9
    done('Biokimia', 3, 'B'), // 9
    done('Agama', 2, 'A'), // 8
    done('Olahraga', 2, 'AB'), // 7
    done('Inggris', 2, 'B'), // 6
    done('Seni', 2, 'BC'), // 5
  ]);

describe('courseGrade', () => {
  it('uses the official letter when one is set', () => {
    expect(courseGrade(done('X', 3, 'AB'))).toEqual({ letter: 'AB', points: 3.5 });
  });
  it('uses the letter of the projected score for a running course', () => {
    const c = kimia({ ...series('Kuis', [80, 70, 90, 60]), ...series('TH', [85, 90, 80, 85]) });
    expect(courseGrade(c)).toEqual({ letter: 'AB', points: 3.5 });
  });
  it('ignores an official letter the course scale does not have', () => {
    const c = kimia({}, { finalLetterOverride: 'A+' });
    expect(courseGrade(c).letter).toBe('AB'); // nothing graded: default pace 75
  });
});

describe('ips', () => {
  it('TC9: 38 points over 12 SKS is 3.1667', () => {
    const { sem } = sem1();
    const r = ips(sem);
    expect(r.actual).toEqual({ value: expect.closeTo(3.1667, 4), sks: 12, points: 38 });
    expect(r.projected.value).toBeCloseTo(3.1667, 4);
  });

  it('TC9b: semester 2 with 18 SKS and 60 points is 3.33', () => {
    const r = ips(sem2());
    expect(r.actual.sks).toBe(18);
    expect(r.actual.points).toBe(60);
    expect(r.actual.value).toBeCloseTo(3.3333, 4);
  });

  it('actual only counts finished courses, projected counts all of them', () => {
    const running = kimia({
      ...series('Kuis', [80, 70, 90, 60]),
      ...series('TH', [85, 90, 80, 85]),
    });
    const sem = semester('Semester 3', [done('Biologi', 3, 'A'), running]);
    const r = ips(sem);
    expect(r.actual).toMatchObject({ sks: 3, points: 12, value: 4 });
    expect(r.projected).toMatchObject({ sks: 6, points: 12 + 3.5 * 3 });
    expect(r.projected.value).toBeCloseTo((12 + 10.5) / 6);
  });

  it('is null when there is nothing to average', () => {
    const r = ips(semester('Kosong', []));
    expect(r.actual).toEqual({ value: null, sks: 0, points: 0 });
    expect(r.projected.value).toBeNull();
  });

  it('is always between 0 and 4 for the ITB letters', () => {
    const letters = ['A', 'AB', 'B', 'BC', 'C', 'D', 'E'];
    const cs = letters.map((l, i) => done(`C${i}`, i + 1, l));
    const v = ips(semester('S', cs)).actual.value!;
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(4);
  });
});

describe('ipk', () => {
  it('TC9b: 98 points over 30 SKS is 3.2667', () => {
    const r = ipk([sem1().sem, sem2()]);
    expect(r.actual).toMatchObject({ sks: 30, points: 98 });
    expect(r.actual.value).toBeCloseTo(3.2667, 4);
  });

  it('TC9c: a retake replaces the older attempt', () => {
    const { kalkulus, sem } = sem1();
    const r = ipk([sem, sem2(kalkulus.id)]);
    // (38 - 10 + 60) / (12 - 4 + 18)
    expect(r.actual).toMatchObject({ sks: 26, points: 88 });
    expect(r.actual.value).toBeCloseTo(3.3846, 4);
    expect(r.projected.value).toBeCloseTo(3.3846, 4);
  });

  it('keeps the older attempt in the actual IPK until the retake is finished', () => {
    const { kalkulus, sem } = sem1();
    const retake = course({
      name: 'Kalkulus',
      sks: 4,
      finalLetterOverride: 'A',
      isRetakeOf: kalkulus.id,
    });
    const r = ipk([sem, semester('Semester 2', [retake])]);
    expect(r.actual).toMatchObject({ sks: 12, points: 38 }); // retake still running, old one counts
    expect(r.projected).toMatchObject({ sks: 8 + 4, points: 28 + 16 }); // old one replaced
  });

  it('a chain of retakes only counts the latest attempt', () => {
    const first = done('Kalkulus', 4, 'E', { id: 'first' });
    const second = done('Kalkulus', 4, 'C', { id: 'second', isRetakeOf: 'first' });
    const third = done('Kalkulus', 4, 'A', { isRetakeOf: 'second' });
    const r = ipk([semester('S1', [first]), semester('S2', [second]), semester('S3', [third])]);
    expect(r.actual).toMatchObject({ sks: 4, points: 16, value: 4 });
  });

  it('is null without any courses', () => {
    expect(ipk([]).actual.value).toBeNull();
  });
});
