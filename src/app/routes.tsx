import type { RouteObject } from 'react-router';
import { SignInPage } from '@/features/auth/SignInPage';
import { HomePage } from '@/features/home/HomePage';
import { OnboardingPage } from '@/features/onboarding/OnboardingPage';
import { AppShell } from './AppShell';
import { NotFoundPage } from './NotFoundPage';
import { RequireOnboarded } from './RequireOnboarded';
import { RouteError } from './RouteError';
import { Root } from './Root';
import {
  CourseDetailPage,
  PlayRoomPage,
  PrivacyPage,
  SemesterDetailPage,
  SemesterListPage,
  SettingsPage,
  TasksPage,
} from './pages';

// Sign-in and onboarding are full screen; everything else needs an onboarded profile and
// lives inside the shell.
export const routes: RouteObject[] = [
  {
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      { path: '/masuk', element: <SignInPage /> },
      { path: '/mulai', element: <OnboardingPage /> },
      {
        element: <RequireOnboarded />,
        children: [
          {
            element: <AppShell />,
            children: [
              {
                // a page that breaks shows its error here, with the menu still around it
                errorElement: <RouteError />,
                children: [
                  { index: true, element: <HomePage /> },
                  { path: 'nilai', element: <SemesterListPage /> },
                  { path: 'nilai/:semesterId', element: <SemesterDetailPage /> },
                  { path: 'nilai/:semesterId/:courseId', element: <CourseDetailPage /> },
                  { path: 'tugas', element: <TasksPage /> },
                  { path: 'santai', element: <PlayRoomPage /> },
                  { path: 'pengaturan', element: <SettingsPage /> },
                  { path: 'privasi', element: <PrivacyPage /> },
                  { path: '*', element: <NotFoundPage /> },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];
