import { defineConfig, devices } from '@playwright/test';

const PORT = 5173;
const AUTH_PORT = 5174;
const PREVIEW_PORT = 4173;
const FAKE_SUPABASE = 'http://localhost:54321'; // never reached: auth.spec answers every request itself

// Chromium runs in the Chrome already installed on the machine (no browser download); the Safari
// projects run in WebKit, the engine under every iPhone browser, as the stand-in for a real iPhone.
const chrome = { channel: 'chrome' } as const;
const iphone = devices['iPhone 14'];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
  },
  projects: [
    {
      name: 'mobile',
      testIgnore: /(auth|pwa)\.spec/,
      use: { ...chrome, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
    {
      name: 'desktop',
      testIgnore: /(auth|pwa)\.spec/,
      use: { ...chrome, viewport: { width: 1280, height: 800 } },
    },
    {
      // the same app, started with Supabase settings so the sign-in and sync screens are on
      name: 'auth',
      testMatch: /auth\.spec/,
      use: {
        ...chrome,
        baseURL: `http://localhost:${AUTH_PORT}`,
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      // the production build served as is: this is where the service worker and offline use are real
      name: 'pwa',
      testMatch: /pwa\.spec/,
      use: {
        ...chrome,
        baseURL: `http://localhost:${PREVIEW_PORT}`,
        viewport: { width: 390, height: 844 },
      },
    },
    // the same specs in WebKit: an iPhone-sized Safari, a desktop Safari, and the sign-in and offline specs
    { name: 'mobile-safari', testIgnore: /(auth|pwa)\.spec/, use: { ...iphone } },
    {
      name: 'desktop-safari',
      testIgnore: /(auth|pwa)\.spec/,
      use: { ...devices['Desktop Safari'] },
    },
    {
      name: 'auth-safari',
      testMatch: /auth\.spec/,
      use: { ...iphone, baseURL: `http://localhost:${AUTH_PORT}` },
    },
    {
      name: 'pwa-safari',
      testMatch: /pwa\.spec/,
      use: { ...iphone, baseURL: `http://localhost:${PREVIEW_PORT}` },
    },
  ],
  webServer: [
    {
      // guest-only app: blank Supabase settings, whatever .env.local says
      command: `npm run dev -- --port ${PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: true,
      env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
    },
    {
      command: `npm run dev -- --port ${AUTH_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${AUTH_PORT}`,
      reuseExistingServer: true,
      env: {
        VITE_SUPABASE_URL: FAKE_SUPABASE,
        VITE_SUPABASE_ANON_KEY: 'test-anon-key',
        VITE_GOOGLE_SIGN_IN: 'true',
      },
    },
    {
      command: `npm run build && npx vite preview --port ${PREVIEW_PORT} --strictPort`,
      url: `http://localhost:${PREVIEW_PORT}`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
    },
  ],
});
