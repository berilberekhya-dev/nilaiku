import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type ProxyOptions } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as {
  version: string;
};

// `vite preview` (and so the browser tests of the production build) sends the same security headers
// Vercel will send, read from the one place they are written down.
const vercelText = readFileSync(new URL('./vercel.json', import.meta.url), 'utf8');
const vercel = JSON.parse(vercelText) as {
  headers: { source: string; headers: { key: string; value: string }[] }[];
};
const securityHeaders = Object.fromEntries(
  vercel.headers.find((h) => h.source === '/(.*)')!.headers.map((h) => [h.key, h.value]),
);

// The address of Neon Auth (a public address, not a secret). The browser never uses it: it asks
// this app's own /neon-auth, which is passed on here while developing and by vercel.json live.
const neonAuth = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), '').NEON_AUTH_URL;
const authProxy: Record<string, ProxyOptions> = neonAuth
  ? {
      '/neon-auth': {
        target: new URL(neonAuth).origin,
        changeOrigin: true,
        rewrite: (path) =>
          path.replace(/^\/neon-auth/, new URL(neonAuth).pathname.replace(/\/$/, '')),
      },
    }
  : {};

export default defineConfig({
  define: { 'import.meta.env.VITE_APP_VERSION': JSON.stringify(version) },
  plugins: [
    {
      // a live build with accounts but the sign-in address still a placeholder would ship an app
      // that cannot sign anyone in: stop it here, with the way out
      name: 'nilaiku-sign-in-address',
      apply: 'build',
      buildStart() {
        const accounts = !!loadEnv('production', process.cwd(), 'VITE_').VITE_NEON_DATA_API_URL;
        if (process.env.VERCEL && accounts && vercelText.includes('YOUR-NEON-AUTH-HOST')) {
          this.error(
            'vercel.json still says YOUR-NEON-AUTH-HOST. Put your Neon Auth URL there (docs/setup-neon-vercel.en.md, step 7.2).',
          );
        }
      },
    },
    react(),
    tailwindcss(),
    VitePWA({
      // she decides when to take a new version (a toast offers it), so a reload never eats a half-typed score
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Nilaiku',
        short_name: 'Nilaiku',
        description: 'Catat nilai kuliahmu, lihat prediksinya, dan kejar targetmu.',
        lang: 'id',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#FFF8EE',
        theme_color: '#FFF8EE',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'pwa-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // the whole app, so every page and toy also opens with no connection
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/neon-auth\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: { proxy: authProxy },
  preview: { headers: securityHeaders, proxy: authProxy },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
});
