import type { RouteObject } from 'react-router';
import { t } from '@/copy/id';
import { AppShell } from './AppShell';
import { NotFoundPage } from './NotFoundPage';
import { Stub } from './Stub';

// Sign-in and onboarding are full screen; everything else lives inside the shell.
export const routes: RouteObject[] = [
  { path: '/masuk', element: <Stub title={t.pages.signIn} /> },
  { path: '/mulai', element: <Stub title={t.pages.onboarding} /> },
  {
    element: <AppShell />,
    children: [
      { index: true, element: <Stub title={t.pages.home} /> },
      { path: 'nilai', element: <Stub title={t.pages.grades} /> },
      { path: 'nilai/:semesterId', element: <Stub title={t.pages.semester} /> },
      { path: 'nilai/:semesterId/:courseId', element: <Stub title={t.pages.course} /> },
      { path: 'tugas', element: <Stub title={t.pages.tasks} /> },
      { path: 'santai', element: <Stub title={t.pages.play} /> },
      { path: 'pengaturan', element: <Stub title={t.pages.settings} /> },
      { path: 'privasi', element: <Stub title={t.pages.privacy} /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
