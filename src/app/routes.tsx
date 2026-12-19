import type { RouteObject } from 'react-router';
import { t } from '@/copy/id';
import { SignInPage } from '@/features/auth/SignInPage';
import { PrivacyPage } from '@/features/privacy/PrivacyPage';
import { CourseDetailPage } from '@/features/course/CourseDetailPage';
import { HomePage } from '@/features/home/HomePage';
import { OnboardingPage } from '@/features/onboarding/OnboardingPage';
import { TasksPage } from '@/features/tasks/TasksPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { SemesterDetailPage } from '@/features/semesters/SemesterDetailPage';
import { SemesterListPage } from '@/features/semesters/SemesterListPage';
import { AppShell } from './AppShell';
import { NotFoundPage } from './NotFoundPage';
import { RequireOnboarded } from './RequireOnboarded';
import { Root } from './Root';
import { Stub } from './Stub';

// Sign-in and onboarding are full screen; everything else needs an onboarded profile and
// lives inside the shell.
export const routes: RouteObject[] = [
  {
    element: <Root />,
    children: [
      { path: '/masuk', element: <SignInPage /> },
      { path: '/mulai', element: <OnboardingPage /> },
      {
        element: <RequireOnboarded />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, element: <HomePage /> },
              { path: 'nilai', element: <SemesterListPage /> },
              { path: 'nilai/:semesterId', element: <SemesterDetailPage /> },
              { path: 'nilai/:semesterId/:courseId', element: <CourseDetailPage /> },
              { path: 'tugas', element: <TasksPage /> },
              { path: 'santai', element: <Stub title={t.pages.play} /> },
              { path: 'pengaturan', element: <SettingsPage /> },
              { path: 'privasi', element: <PrivacyPage /> },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
];
