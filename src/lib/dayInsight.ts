import { differenceInCalendarDays, parseISO } from 'date-fns';
import {
  DEFAULT_SETTINGS,
  requiredScores,
  suggestTargets,
  type CourseTree,
  type GradingSettings,
  type Insight,
  type SemesterTree,
} from '@/lib/grading';

export type DayInsight =
  | {
      kind: 'due-item';
      courseName: string;
      itemName: string;
      /** Whole days from today; 0 is today. */
      days: number;
      /** The score the item needs for `letter`, on the item's own scale. */
      score: number;
      max: number;
      letter: string;
    }
  | { kind: 'hint'; insight: Insight };

/** Only exams in the next month are "of the day"; further out is not news yet. */
const WINDOW_DAYS = 30;

/** Her own target first, then the realistic letter, then the challenge. */
function goals(course: CourseTree, settings: GradingSettings): string[] {
  const s = suggestTargets(course, settings);
  return [course.targetGrade, s.recommended, s.challenge?.letter].filter((l): l is string => !!l);
}

/**
 * One line for Beranda: the closest ungraded item with a due date and the score it needs, e.g.
 * "UAS Tulis tinggal 3 hari lagi, 81 untuk dapat A". With no dated item, one of the course hints.
 */
export function insightOfDay(
  semester: SemesterTree,
  today: Date,
  distribution: 'rata' | 'kekuatan',
  settings: GradingSettings = DEFAULT_SETTINGS,
): DayInsight | null {
  const running = semester.courses.filter((c) => c.status === 'berjalan');

  const upcoming = running
    .flatMap((course) =>
      course.components.flatMap((component) =>
        component.items
          .filter((item) => item.score === null && item.dueDate)
          .map((item) => ({
            course,
            item,
            days: differenceInCalendarDays(parseISO(item.dueDate!), today),
          })),
      ),
    )
    .filter((x) => x.days >= 0 && x.days <= WINDOW_DAYS)
    .sort((a, b) => a.days - b.days);

  for (const { course, item, days } of upcoming) {
    for (const letter of goals(course, settings)) {
      const required = requiredScores(course, letter, settings);
      const need =
        required.status === 'reachable'
          ? required.perItem.find((p) => p.itemId === item.id)
          : undefined;
      if (need) {
        return {
          kind: 'due-item',
          courseName: course.name,
          itemName: item.name,
          days,
          score: distribution === 'rata' ? need.evenRaw : need.targetRaw,
          max: need.maxScore,
          letter,
        };
      }
    }
  }

  for (const course of running) {
    const hint = suggestTargets(course, settings).insights[0];
    if (hint) return { kind: 'hint', insight: hint };
  }
  return null;
}
