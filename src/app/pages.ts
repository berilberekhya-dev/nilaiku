import { lazy } from 'react';

// Heavier pages load when they are first opened, so the first screen stays light.
const page = <T extends string>(load: () => Promise<Record<T, React.ComponentType>>, name: T) =>
  lazy(() => load().then((m) => ({ default: m[name] })));

export const CourseDetailPage = page(
  () => import('@/features/course/CourseDetailPage'),
  'CourseDetailPage',
);
export const SettingsPage = page(() => import('@/features/settings/SettingsPage'), 'SettingsPage');
export const TasksPage = page(() => import('@/features/tasks/TasksPage'), 'TasksPage');
export const PrivacyPage = page(() => import('@/features/privacy/PrivacyPage'), 'PrivacyPage');
export const SemesterDetailPage = page(
  () => import('@/features/semesters/SemesterDetailPage'),
  'SemesterDetailPage',
);
export const SemesterListPage = page(
  () => import('@/features/semesters/SemesterListPage'),
  'SemesterListPage',
);
export const PlayRoomPage = page(() => import('@/features/play/PlayRoomPage'), 'PlayRoomPage');
