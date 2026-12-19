import { describe, expect, it } from 'vitest';
import { suggestTargets } from '../suggest';
import { comp, course, item, kimia, series } from './fixtures';

const tc2 = () => kimia({ ...series('Kuis', [60, 55, 65, 50]), ...series('TH', [70, 65, 75, 70]) });
const kinds = (c: Parameters<typeof suggestTargets>[0]) =>
  suggestTargets(c).insights.map((i) => i.kind);

describe('insights', () => {
  it('names the exams that are still ahead and how much of the grade they decide', () => {
    const insight = suggestTargets(tc2()).insights.find((i) => i.kind === 'exams-decide');
    expect(insight).toEqual({ kind: 'exams-decide', names: ['UTS', 'UAS'], percent: 50 });
  });

  it('stays quiet about exams once less than a quarter of the grade is left in them', () => {
    const c = course({
      components: [
        comp('UTS', 'uts', 20, [item('UTS', null)]),
        comp('Kuis', 'kuis', 80, [item('K1', 90)]),
      ],
    });
    expect(kinds(c)).not.toContain('exams-decide');
  });

  it('praises a steady component: three or more scores within 10 points and 70+ on average', () => {
    const c = kimia({ ...series('Kuis', [80, 82, 84, 83]) });
    const insight = suggestTargets(c).insights.find((i) => i.kind === 'steady');
    expect(insight).toEqual({ kind: 'steady', componentName: 'Kuis', decade: 80 });
  });

  it('does not call scores steady when they swing, are too few, or are low', () => {
    expect(kinds(kimia({ ...series('Kuis', [60, 95, 80, 85]) }))).not.toContain('steady');
    expect(kinds(kimia({ ...series('Kuis', [80, 82]) }))).not.toContain('steady');
    expect(kinds(kimia({ ...series('Kuis', [50, 52, 55, 51]) }))).not.toContain('steady');
  });

  it('picks the steadiest-strong component when several qualify', () => {
    const c = kimia({
      ...series('Kuis', [72, 74, 75, 73]),
      ...series('TH', [88, 90, 89, 91]),
    });
    const steady = suggestTargets(c).insights.filter((i) => i.kind === 'steady');
    expect(steady).toEqual([{ kind: 'steady', componentName: 'Tugas Harian', decade: 80 }]);
  });

  it('says what the biggest open item needs for the challenge letter', () => {
    const insight = suggestTargets(tc2()).insights.find((i) => i.kind === 'item-needed');
    // challenge AB needs 78.46 -> 79; UTS Tulis and UAS Tulis tie at 17.5%, the first one wins
    expect(insight).toEqual({
      kind: 'item-needed',
      letter: 'AB',
      itemName: 'UTS Tulis',
      score: 79,
      max: 100,
    });
  });

  it('uses the course target grade instead of the challenge when one is set', () => {
    const c = tc2();
    c.targetGrade = 'B';
    const insight = suggestTargets(c).insights.find((i) => i.kind === 'item-needed');
    expect(insight).toMatchObject({ letter: 'B', score: 67 });
  });

  it('falls back to the challenge when the target letter is no longer in the scale', () => {
    const c = tc2();
    c.targetGrade = 'A+';
    expect(suggestTargets(c).insights.find((i) => i.kind === 'item-needed')).toMatchObject({
      letter: 'AB',
    });
  });

  it('gives no item hint when the chosen target is already secured', () => {
    const c = tc2();
    c.targetGrade = 'E';
    expect(kinds(c)).not.toContain('item-needed');
  });

  it('gives no item hint when the chosen target is out of reach', () => {
    const c = course({
      components: [
        comp('A', 'uts', 80, [item('A1', 12.5)]),
        comp('B', 'uas', 20, [item('B1', null)]),
      ],
      targetGrade: 'A',
    });
    expect(kinds(c)).not.toContain('item-needed');
  });

  it('gives no item hint when there is no target and nothing to challenge', () => {
    const c = course({
      components: [
        comp('A', 'uts', 85, [item('A1', 82, { max: 85 })]),
        comp('B', 'uas', 15, [item('B1', null)]),
      ],
    });
    expect(kinds(c)).not.toContain('item-needed');
  });

  it('orders the hints: item needed, steady, exams ahead', () => {
    const c = kimia({ ...series('Kuis', [80, 82, 84, 83]) });
    c.targetGrade = 'A';
    expect(kinds(c)).toEqual(['item-needed', 'steady', 'exams-decide']);
  });
});
