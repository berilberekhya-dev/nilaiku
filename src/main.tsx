import '@/lib/noEval'; // first: it has to run before any schema is built
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from '@/app/routes';
import { captureAuthError } from '@/auth/authError';
import '@/lib/installPrompt';
import '@/styles/index.css';

captureAuthError(); // before anything reads the address: a failed sign-in comes back in it

if (import.meta.env.DEV) void import('./dev');
if (import.meta.env.PROD) void import('./pwa');

const router = createBrowserRouter(routes);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
