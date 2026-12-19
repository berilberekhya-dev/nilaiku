import type { ID } from '@/db/types';
import { courseSummary, type CourseSummary } from './course';
import { DEFAULT_SETTINGS, type CourseTree, type GradingSettings } from './types';

/**
 * What-if: treat the planned scores (item id -> score in the item's own scale) as graded.
 * Only ungraded items take a planned score, and the real course is never touched.
 */
export function simulate(
  course: CourseTree,
  planned: Record<ID, number>,
  settings: GradingSettings = DEFAULT_SETTINGS,
): CourseSummary {
  const withPlans: CourseTree = {
    ...course,
    components: course.components.map((c) => ({
      ...c,
      items: c.items.map((i) =>
        i.score === null && i.id in planned ? { ...i, score: planned[i.id]! } : i,
      ),
    })),
  };
  return courseSummary(withPlans, settings);
}
