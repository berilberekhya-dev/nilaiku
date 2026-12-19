import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '@/db/db';
import { useSemesterTrees } from '@/db/hooks';
import type { Task } from '@/db/types';
import type { ColorKey } from '@/lib/colors';

/** Every live task, in board order. undefined while loading. */
export function useTasks(): Task[] | undefined {
  return useLiveQuery(
    async () =>
      (await db.tasks.toArray())
        .filter((t) => t.deletedAt === null)
        .sort((a, b) => a.order - b.order),
    [],
  );
}

export interface CourseInfo {
  id: string;
  name: string;
  emoji: string;
  color: ColorKey;
  semesterId: string;
  items: { id: string; name: string; dueDate?: string; score: number | null; maxScore: number }[];
}

/** Courses by id, with their items, for chips, selects and the grade items that have a due date. */
export function useCourseInfos(): Record<string, CourseInfo> | undefined {
  const trees = useSemesterTrees();
  return useMemo(() => {
    if (!trees) return undefined;
    const out: Record<string, CourseInfo> = {};
    for (const s of trees) {
      for (const c of s.courses) {
        out[c.id] = {
          id: c.id,
          name: c.name,
          emoji: c.emoji,
          color: c.color as ColorKey,
          semesterId: s.id,
          items: c.components.flatMap((k) =>
            k.items.map((i) => ({
              id: i.id,
              name: i.name,
              dueDate: i.dueDate,
              score: i.score,
              maxScore: i.maxScore,
            })),
          ),
        };
      }
    }
    return out;
  }, [trees]);
}
