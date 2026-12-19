import { describe, expect, it } from 'vitest';
import { analyze, courseSummary } from '../course';
import { comp, course, item, kimia, series } from './fixtures';

const tc1 = () => kimia({ ...series('Kuis', [80, 70, 90, 60]), ...series('TH', [85, 90, 80, 85]) });
const tc2 = () => kimia({ ...series('Kuis', [60, 55, 65, 50]), ...series('TH', [70, 65, 75, 70]) });

describe('courseSummary', () => {
  it('TC1: strong start, nothing else graded', () => {
    const s = courseSummary(tc1());
    expect(s.gradedWeight).toBeCloseTo(35);
    expect(s.remainingWeight).toBeCloseTo(65);
    expect(s.secured).toBeCloseTo(27.75);
    expect(s.avg).toBeCloseTo(79.29, 2);
    expect(s.max).toBeCloseTo(92.75);
    expect(s.projected).toBeCloseTo(79.29, 2);
    expect(s.projectedLetter).toBe('AB');
    expect(s.isEstimate).toBe(false);
    expect(s.status).toBe('running');
  });

  it('TC2: weaker start', () => {
    const s = courseSummary(tc2());
    expect(s.secured).toBeCloseTo(22);
    expect(s.avg).toBeCloseTo(62.86, 2);
    expect(s.projected).toBeCloseTo(62.86, 2);
    expect(s.projectedLetter).toBe('BC');
  });

  it('TC3: only UTS Tulis graded, the rest follow that pace', () => {
    const c = kimia({ 'UTS Tulis': 80 });
    const s = courseSummary(c);
    expect(s.secured).toBeCloseTo(14);
    expect(s.avg).toBeCloseTo(80);
    expect(s.projected).toBeCloseTo(80);
    expect(s.projectedLetter).toBe('A');
    const uts = s.components.find((x) => x.componentId === c.components[2]!.id)!;
    expect(uts.avg).toBeCloseTo(80);
    expect(uts.gradedWeight).toBeCloseTo(17.5);
    expect(uts.remainingWeight).toBeCloseTo(7.5);
    const kuis = s.components[0]!;
    expect(kuis.avg).toBeNull();
    expect(kuis.remainingWeight).toBeCloseTo(20);
    const pace = (name: string) => analyze(c).remaining.find((r) => r.item.name === name)!.pace;
    expect(pace('UTS Praktikum')).toBeCloseTo(80);
    expect(pace('Kuis 1')).toBeCloseTo(80);
  });

  it('a remaining item follows its own component average before the course average', () => {
    const c = kimia({ ...series('Kuis', [100, 100]), ...series('TH', [50, 50]) });
    const r = analyze(c).remaining;
    expect(r.find((x) => x.item.name === 'Kuis 3')!.pace).toBeCloseTo(100);
    expect(r.find((x) => x.item.name === 'TH 3')!.pace).toBeCloseTo(50);
    // a component with nothing graded uses the course average
    const s = courseSummary(c);
    expect(r.find((x) => x.item.name === 'UAS Tulis')!.pace).toBeCloseTo(s.avg!);
  });

  it('TC11: nothing graded falls back to the default pace and is only an estimate', () => {
    const s = courseSummary(kimia());
    expect(s.avg).toBeNull();
    expect(s.secured).toBe(0);
    expect(s.max).toBeCloseTo(100);
    expect(s.projected).toBeCloseTo(75);
    expect(s.projectedLetter).toBe('AB');
    expect(s.isEstimate).toBe(true);
  });

  it('uses the default pace from the settings it is given', () => {
    const s = courseSummary(kimia(), { defaultPace: 60, realisticMargin: 5, effortMargin: 15 });
    expect(s.projected).toBeCloseTo(60);
    expect(s.projectedLetter).toBe('BC');
  });

  it('TC12: drop lowest, the Kuis average ignores the dropped score', () => {
    const c = course({
      components: [
        comp('Kuis', 'kuis', 20, [item('K1', 80), item('K2', 70), item('K3', 90), item('K4', 60)], {
          dropLowest: 1,
        }),
        comp('UAS', 'uas', 80, [item('UAS', null)]),
      ],
    });
    const s = courseSummary(c);
    expect(s.components[0]!.avg).toBeCloseTo(80);
    expect(s.components[0]!.secured).toBeCloseTo(16);
    expect(s.components[0]!.dropPending).toBe(false);
  });

  it('TC12b: with one quiz missing nothing is dropped and the hint flag shows', () => {
    const c = course({
      components: [
        comp(
          'Kuis',
          'kuis',
          20,
          [item('K1', 80), item('K2', 70), item('K3', 90), item('K4', null)],
          {
            dropLowest: 1,
          },
        ),
        comp('UAS', 'uas', 80, [item('UAS', null)]),
      ],
    });
    const s = courseSummary(c);
    expect(s.components[0]!.avg).toBeCloseTo(80);
    expect(s.components[0]!.dropPending).toBe(true);
  });

  it('TC13: everything graded means complete, and projected is the final grade', () => {
    const c = course({ components: [comp('Total', 'lainnya', 100, [item('Semua', 81.4)])] });
    const s = courseSummary(c);
    expect(s.status).toBe('complete');
    expect(s.remainingWeight).toBe(0);
    expect(s.projected).toBeCloseTo(81.4);
    expect(s.max).toBeCloseTo(81.4);
    expect(s.projectedLetter).toBe('A');
    expect(s.isEstimate).toBe(false);
  });

  it('TC4: 18 of 20 on Kuis 1 secures 4.5 points', () => {
    const c = kimia();
    c.components[0]!.items[0]!.maxScore = 20;
    c.components[0]!.items[0]!.score = 18;
    const s = courseSummary(c);
    expect(s.secured).toBeCloseTo(4.5);
    expect(s.avg).toBeCloseTo(90);
  });

  it('TC5: weights adding up to 90 are normalized, so a perfect score is 100', () => {
    const c = course({
      components: [
        comp('A', 'kuis', 50, [item('A1', 100), item('A2', 100)]),
        comp('B', 'uts', 40, [item('B1', 100)]),
      ],
    });
    const s = courseSummary(c);
    expect(s.weightTotal).toBe(90);
    expect(s.weightWarning).toBe(true);
    expect(s.projected).toBeCloseTo(100);
  });

  it('has no weight warning when the components add up to 100', () => {
    const s = courseSummary(kimia());
    expect(s.weightTotal).toBe(100);
    expect(s.weightWarning).toBe(false);
  });

  it('TC6: a strong graded part but a small remainder caps the maximum', () => {
    const c = course({
      components: [
        comp('A', 'uts', 80, [item('A1', 12.5)]),
        comp('B', 'uas', 20, [item('B1', null)]),
      ],
    });
    const s = courseSummary(c);
    expect(s.secured).toBeCloseTo(10);
    expect(s.max).toBeCloseTo(30);
  });

  it('TC7: already secured points above the A cut-off', () => {
    const c = course({
      components: [
        comp('A', 'uts', 85, [item('A1', 82, { max: 85 })]),
        comp('B', 'uas', 15, [item('B1', null)]),
      ],
    });
    expect(courseSummary(c).secured).toBeCloseTo(82);
  });

  it('an ungraded item that carries no weight does not keep the course running', () => {
    // found by the property test: custom weights of 0 leave nothing that can change the grade
    const c = course({
      components: [
        comp(
          'Tugas',
          'tugas',
          100,
          [item('T1', null, { customWeight: 0 }), item('T2', 60, { customWeight: 1 })],
          {
            itemWeighting: 'custom',
          },
        ),
      ],
    });
    const s = courseSummary(c);
    expect(s.remainingWeight).toBe(0);
    expect(s.status).toBe('complete');
    expect(s.isEstimate).toBe(false);
    expect(s.projected).toBeCloseTo(60);
  });

  it('a course without any items is empty, not complete', () => {
    const s = courseSummary(course({ components: [comp('Kuis', 'kuis', 100, [])] }));
    expect(s.status).toBe('empty');
    expect(s.avg).toBeNull();
    // the weight is still there to be earned, so the projection is the default-pace estimate
    expect(s.isEstimate).toBe(true);
  });
});
