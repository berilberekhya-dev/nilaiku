import { analyze } from './course';
import { requiredScores } from './target';
import { EPS, type CourseTree, type GradingSettings } from './types';
import { normalizeScore } from './weights';

// Structured hints; the UI turns each one into a sentence from src/copy/id.ts.
export type Insight =
  | { kind: 'item-needed'; letter: string; itemName: string; score: number; max: number }
  | { kind: 'steady'; componentName: string; decade: number }
  | { kind: 'exams-decide'; names: string[]; percent: number };

/** Hints are shown when the exams still ahead decide at least this share of the grade. */
const EXAMS_MIN_PERCENT = 25;

/** `goal` is the letter she is aiming for (her target grade, else the challenge). */
export function buildInsights(
  course: CourseTree,
  goal: string | null,
  settings: GradingSettings,
): Insight[] {
  const { summary, remaining } = analyze(course, settings);
  const out: Insight[] = [];

  // "Untuk AB, UAS Tulis minimal 78." The open item with the biggest weight is the best lever.
  if (goal) {
    const req = requiredScores(course, goal, settings);
    if (req.status === 'reachable') {
      const biggest = remaining.reduce((a, b) => (b.w > a.w + EPS ? b : a));
      const need = req.perItem.find((p) => p.itemId === biggest.item.id)!;
      out.push({
        kind: 'item-needed',
        letter: goal,
        itemName: biggest.item.name,
        score: need.targetRaw,
        max: need.maxScore,
      });
    }
  }

  // "Kuis kamu stabil di 80-an": 3+ scores within 10 points and 70+ on average, the best one.
  let steady: Insight | null = null;
  let bestAvg = 0;
  for (const c of course.components) {
    const ps = c.items.map(normalizeScore).filter((p): p is number => p !== null);
    if (ps.length < 3) continue;
    const avg = ps.reduce((a, b) => a + b, 0) / ps.length;
    if (Math.max(...ps) - Math.min(...ps) <= 10 && avg >= 70 && avg > bestAvg) {
      bestAvg = avg;
      steady = { kind: 'steady', componentName: c.name, decade: Math.floor(avg / 10) * 10 };
    }
  }
  if (steady) out.push(steady);

  // "UTS dan UAS menentukan 50% nilaimu, masih banyak ruang!"
  const exams = course.components
    .filter((c) => c.kind === 'uts' || c.kind === 'uas')
    .map((c) => ({
      name: c.name,
      left: summary.components.find((s) => s.componentId === c.id)!.remainingWeight,
    }))
    .filter((e) => e.left > EPS);
  const percent = exams.reduce((sum, e) => sum + e.left, 0);
  if (percent >= EXAMS_MIN_PERCENT - EPS) {
    out.push({ kind: 'exams-decide', names: exams.map((e) => e.name), percent });
  }

  return out;
}
