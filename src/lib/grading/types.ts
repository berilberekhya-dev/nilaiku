import type { Component, Course, Item, Semester } from '@/db/types';

// The engine takes plain trees assembled by a hook (soft-deleted rows already filtered out,
// components and items already sorted by `order`), so tests can build them by hand.
export type ComponentTree = Component & { items: Item[] };
export type CourseTree = Course & { components: ComponentTree[] };
export type SemesterTree = Semester & { courses: CourseTree[] };

/** The three profile settings the engine needs. */
export interface GradingSettings {
  defaultPace: number;
  realisticMargin: number;
  effortMargin: number;
}

export const DEFAULT_SETTINGS: GradingSettings = {
  defaultPace: 75,
  realisticMargin: 5,
  effortMargin: 15,
};

export type Tier = 'aman' | 'realistis' | 'usaha' | 'tryhard' | 'mustahil';

/** Float noise allowance for every comparison in the engine. */
export const EPS = 1e-9;
