import type { ID, Item } from '@/db/types';
import { toLetter } from './scale';
import {
  DEFAULT_SETTINGS,
  EPS,
  type ComponentTree,
  type CourseTree,
  type GradingSettings,
} from './types';
import { weigh } from './weights';

export interface ComponentStat {
  componentId: ID;
  /** Weighted mean of its graded items (0-100); null while none is graded. */
  avg: number | null;
  /** Percent of the course already graded / still open in this component. */
  gradedWeight: number;
  remainingWeight: number;
  /** Course points already earned in this component. */
  secured: number;
  /** "Drop lowest" is set but waits until every item is graded. */
  dropPending: boolean;
}

export interface CourseSummary {
  /** empty: no items yet. running: weight is still open. complete: nothing left that can change it. */
  status: 'empty' | 'running' | 'complete';
  /** "Rata-rata sejauh ini": average performance on what is graded, null when nothing is. */
  avg: number | null;
  /** "Poin aman": points already locked in. */
  secured: number;
  /** "Nilai maksimal": best possible final. */
  max: number;
  /** "Prediksi akhir": final grade if she keeps her current pace. */
  projected: number;
  projectedLetter: string;
  /** Nothing graded yet, so the projection only uses the default pace ("Perkiraan awal"). */
  isEstimate: boolean;
  gradedWeight: number;
  remainingWeight: number;
  weightTotal: number;
  /** Component weights do not add up to 100 ("Total bobot belum 100%"). */
  weightWarning: boolean;
  components: ComponentStat[];
}

export interface RemainingItem {
  item: Item;
  componentId: ID;
  /** Effective weight, percent of the course. */
  w: number;
  /** Score (0-100) she is expected to get at her current pace. */
  pace: number;
}

export interface CourseAnalysis {
  summary: CourseSummary;
  remaining: RemainingItem[];
}

/**
 * A weighted component without items is not "nothing": it still decides part of the grade, it
 * just has not been entered yet. It counts as one open item named like the component.
 */
const placeholderFor = (c: ComponentTree): Item => ({
  id: `placeholder:${c.id}`,
  componentId: c.id,
  name: c.name,
  maxScore: 100,
  score: null,
  order: 0,
  userId: c.userId,
  updatedAt: c.updatedAt,
  deletedAt: null,
});

/** The course with every open item given a score of `percent` of its own maximum. */
const withOpenItemsAt = (course: CourseTree, percent: number): CourseTree => ({
  ...course,
  components: course.components.map((c) => ({
    ...c,
    items: c.items.map((i) =>
      i.score === null ? { ...i, score: (percent * i.maxScore) / 100 } : i,
    ),
  })),
});

/**
 * The final score if every open item, and every component that has no items yet, gets the same
 * `percent`. A "drop lowest" that is still waiting for the last item counts as it will then.
 */
export function finalAtUniform(
  course: CourseTree,
  percent: number,
  settings: GradingSettings = DEFAULT_SETTINGS,
): number {
  const { summary } = analyzeBase(withOpenItemsAt(course, percent), settings);
  return summary.secured + (summary.remainingWeight * percent) / 100; // what is left has no items to score
}

/**
 * Summary plus the ungraded items with their paces; target and suggestion math build on this.
 * While a "drop lowest" waits for its last item, the plain average is only a safe floor: the
 * best possible score is worked out as if everything still open were aced and then dropped.
 */
export function analyze(
  course: CourseTree,
  settings: GradingSettings = DEFAULT_SETTINGS,
): CourseAnalysis {
  const base = analyzeBase(course, settings);
  if (base.summary.components.some((c) => c.dropPending)) {
    base.summary.max = Math.max(base.summary.max, finalAtUniform(course, 100, settings));
  }
  return base;
}

function analyzeBase(course: CourseTree, settings: GradingSettings): CourseAnalysis {
  const weighed = weigh(course);
  const components: ComponentStat[] = [];
  const open: { item: Item; componentId: ID; w: number }[] = [];
  let secured = 0;
  let gradedWeight = 0;
  let remainingWeight = 0;
  let itemCount = 0;

  for (const wc of weighed.components) {
    let cSecured = 0;
    let cGraded = 0;
    let cRemaining = 0;
    let shareSum = 0;
    let shareScore = 0;
    for (const wi of wc.items) {
      itemCount++;
      if (wi.p === null) {
        cRemaining += wi.w;
        open.push({ item: wi.item, componentId: wc.component.id, w: wi.w });
      } else {
        cSecured += (wi.w * wi.p) / 100;
        cGraded += wi.w;
        shareSum += wi.share;
        shareScore += wi.share * wi.p;
      }
    }
    const heldBack = wc.component.weight * weighed.factor;
    if (wc.items.length === 0 && heldBack > EPS) {
      cRemaining += heldBack;
      open.push({ item: placeholderFor(wc.component), componentId: wc.component.id, w: heldBack });
    }
    components.push({
      componentId: wc.component.id,
      avg: shareSum > 0 ? shareScore / shareSum : null,
      gradedWeight: cGraded,
      remainingWeight: cRemaining,
      secured: cSecured,
      dropPending: wc.dropPending,
    });
    secured += cSecured;
    gradedWeight += cGraded;
    remainingWeight += cRemaining;
  }

  const avg = gradedWeight > 0 ? (secured / gradedWeight) * 100 : null;
  const avgOf = new Map(components.map((c) => [c.componentId, c.avg]));
  // Pace: the component's own average, else the course average, else the default pace.
  const remaining = open.map((o) => ({
    ...o,
    pace: avgOf.get(o.componentId) ?? avg ?? settings.defaultPace,
  }));
  const projected = remaining.reduce((sum, r) => sum + (r.w * r.pace) / 100, secured);
  // Only weight that is still open can change the grade; an ungraded item without weight cannot.
  const running = remainingWeight > EPS;

  return {
    remaining,
    summary: {
      status: itemCount === 0 ? 'empty' : running ? 'running' : 'complete',
      avg,
      secured,
      max: secured + remainingWeight,
      projected,
      projectedLetter: toLetter(projected, course.scale),
      isEstimate: avg === null && running,
      gradedWeight,
      remainingWeight,
      weightTotal: weighed.total,
      weightWarning: Math.abs(weighed.total - 100) > EPS,
      components,
    },
  };
}

export const courseSummary = (
  course: CourseTree,
  settings: GradingSettings = DEFAULT_SETTINGS,
): CourseSummary => analyze(course, settings).summary;
