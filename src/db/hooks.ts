import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import {
  DEFAULT_SETTINGS,
  type CourseTree,
  type GradingSettings,
  type SemesterTree,
} from '@/lib/grading';
import { assemble } from './assemble';
import { db } from './db';
import { getProfile } from './repo';
import type { Profile } from './types';

/** Every live semester with its courses, components and items. undefined while loading. */
export function useSemesterTrees(): SemesterTree[] | undefined {
  return useLiveQuery(
    async () =>
      assemble({
        semesters: await db.semesters.toArray(),
        courses: await db.courses.toArray(),
        components: await db.components.toArray(),
        items: await db.items.toArray(),
      }),
    [],
  );
}

/** undefined while loading, null when there is no such semester. */
export function useSemesterTree(semesterId: string): SemesterTree | null | undefined {
  const trees = useSemesterTrees();
  return useMemo(
    () => (trees === undefined ? undefined : (trees.find((s) => s.id === semesterId) ?? null)),
    [trees, semesterId],
  );
}

/** undefined while loading, null when there is no such course. */
export function useCourseTree(
  courseId: string,
): { semester: SemesterTree; course: CourseTree } | null | undefined {
  const trees = useSemesterTrees();
  return useMemo(() => {
    if (trees === undefined) return undefined;
    const semester = trees.find((s) => s.courses.some((c) => c.id === courseId));
    const course = semester?.courses.find((c) => c.id === courseId);
    return semester && course ? { semester, course } : null;
  }, [trees, courseId]);
}

/** undefined while loading, null before onboarding created one. */
export function useProfile(): Profile | null | undefined {
  return useLiveQuery(async () => (await getProfile()) ?? null, []);
}

/** The numbers the grading engine needs, from the profile or the defaults. */
export function useGradingSettings(): GradingSettings {
  const profile = useProfile();
  return useMemo(
    () =>
      profile
        ? {
            defaultPace: profile.defaultPace,
            realisticMargin: profile.realisticMargin,
            effortMargin: profile.effortMargin,
          }
        : DEFAULT_SETTINGS,
    [profile],
  );
}
