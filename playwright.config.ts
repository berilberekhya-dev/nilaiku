import { defineConfig, devices } from '@playwright/test';
import { DATA_API as FAKE_DATA_API } from './e2e/fakeNeon'; // never reached: the specs answer every request themselves

const PORT = 5173;
const AUTH_PORT = 5174;
const PREVIEW_PORT = 4173;
const NEON_PREVIEW_PORT = 4174;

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
      testIgnore: /(auth|pwa|csp-neon)\.spec/,
      use: { ...chrome, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
    {
      name: 'desktop',
      testIgnore: /(auth|pwa|csp-neon)\.spec/,
      use: { ...chrome, viewport: { width: 1280, height: 800 } },
    },
    {
      // the same app, started with Neon settings so the sign-in and sync screens are on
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
    { name: 'mobile-safari', testIgnore: /(auth|pwa|csp-neon)\.spec/, use: { ...iphone } },
    {
      name: 'desktop-safari',
      testIgnore: /(auth|pwa|csp-neon)\.spec/,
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
    // the production build WITH Neon settings, under the live security headers: signing in and syncing
    {
      name: 'neon',
      testMatch: /csp-neon\.spec/,
      use: {
        ...chrome,
        baseURL: `http://localhost:${NEON_PREVIEW_PORT}`,
        viewport: { width: 390, height: 844 },
      },
    },
    {
      name: 'neon-safari',
      testMatch: /csp-neon\.spec/,
      use: { ...iphone, baseURL: `http://localhost:${NEON_PREVIEW_PORT}` },
    },
  ],
  webServer: [
    {
      // guest-only app: blank Neon settings, whatever .env.local says
      command: `npm run dev -- --port ${PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: true,
      env: { VITE_NEON_DATA_API_URL: '', NEON_AUTH_URL: '' },
    },
    {
      command: `npm run dev -- --port ${AUTH_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${AUTH_PORT}`,
      reuseExistingServer: true,
      env: {
        VITE_NEON_DATA_API_URL: FAKE_DATA_API,
        NEON_AUTH_URL: '',
        VITE_GOOGLE_SIGN_IN: 'true',
      },
    },
    {
      command: `npm run build && npx vite preview --port ${PREVIEW_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${PREVIEW_PORT}`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: { VITE_NEON_DATA_API_URL: '', NEON_AUTH_URL: '' },
    },
    {
      command: `npx vite build --outDir dist-neon --emptyOutDir && npx vite preview --outDir dist-neon --port ${NEON_PREVIEW_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${NEON_PREVIEW_PORT}`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: { VITE_NEON_DATA_API_URL: FAKE_DATA_API, NEON_AUTH_URL: '' },
    },
  ],
});
