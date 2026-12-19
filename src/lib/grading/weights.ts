import type { ID, Item } from '@/db/types';
import type { ComponentTree, CourseTree } from './types';

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** The item's score as a 0-100 percentage of its own max; null while it has no score. */
export function normalizeScore(item: Pick<Item, 'score' | 'maxScore'>): number | null {
  if (item.score === null) return null;
  if (!(item.maxScore > 0)) return 0;
  return clamp((100 * item.score) / item.maxScore, 0, 100);
}

export const weightTotal = (components: { weight: number }[]): number =>
  components.reduce((sum, c) => sum + c.weight, 0);

export interface WeighedItem {
  item: Item;
  /** Effective weight, in percent of the whole course. */
  w: number;
  /** Normalized score 0-100, null while ungraded. */
  p: number | null;
  /** Share inside its component (1 for equal weighting, 0 when dropped). */
  share: number;
  dropped: boolean;
}

export interface WeighedComponent {
  component: ComponentTree;
  items: WeighedItem[];
  /** "Drop lowest" is set but waits until every item in the component is graded. */
  dropPending: boolean;
}

export interface Weighed {
  components: WeighedComponent[];
  /** Sum of the component weights; not 100 means the UI shows a warning. */
  total: number;
  /** What every component weight is multiplied by so the course totals 100. */
  factor: number;
}

function weighComponent(c: ComponentTree, factor: number): WeighedComponent {
  const ps = c.items.map(normalizeScore);
  const allGraded = ps.every((p) => p !== null);
  const drop = clamp(c.dropLowest, 0, Math.max(0, c.items.length - 1));
  const dropActive = drop > 0 && allGraded;

  // The lowest scores go; ties drop the earlier item so the result is deterministic.
  const dropped = new Set(
    dropActive
      ? ps
          .map((p, i) => ({ p: p!, i }))
          .sort((a, b) => a.p - b.p || a.i - b.i)
          .slice(0, drop)
          .map((x) => x.i)
      : [],
  );
  const kept = (i: number) => !dropped.has(i);

  let shares = c.items.map((it, i) =>
    kept(i) ? (c.itemWeighting === 'custom' ? Math.max(0, it.customWeight ?? 0) : 1) : 0,
  );
  if (!shares.some((s) => s > 0)) shares = c.items.map((_, i) => (kept(i) ? 1 : 0));
  const sum = shares.reduce((a, b) => a + b, 0);

  return {
    component: c,
    dropPending: drop > 0 && !allGraded,
    items: c.items.map((item, i) => ({
      item,
      p: ps[i]!,
      share: shares[i]!,
      dropped: dropped.has(i),
      w: sum > 0 ? (c.weight * factor * shares[i]!) / sum : 0,
    })),
  };
}

/** Weighs every item: effective weight, normalized score, drop-lowest applied. */
export function weigh(course: CourseTree): Weighed {
  const total = weightTotal(course.components);
  // Components that do not add up to 100 are scaled so the course still totals 100.
  const factor = total > 0 ? 100 / total : 0;
  return { total, factor, components: course.components.map((c) => weighComponent(c, factor)) };
}

/** Effective weight of every item, in percent of the course. */
export function effectiveWeights(course: CourseTree): Record<ID, number> {
  const out: Record<ID, number> = {};
  for (const c of weigh(course).components) for (const i of c.items) out[i.item.id] = i.w;
  return out;
}
