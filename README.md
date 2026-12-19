# Nilaiku

A grade tracker for Indonesian university students. Each course has weighted components and items, and the app shows the current and projected grade, the score needed for a target letter, IPS and IPK. Works offline, installs as a PWA, and syncs between devices.

## Run it

```sh
npm install
npm run dev     # http://localhost:5173
npm test        # unit tests (Vitest)
npm run e2e     # browser tests (Playwright, uses the Chrome that is already installed)
npm run lint
npm run build
```

Copy `.env.example` to `.env.local` and fill in the Supabase URL and anon key (needed from the sync milestone on). Never commit `.env.local` or a service-role key.

## Where things live

| Path               | What                                                  |
| ------------------ | ----------------------------------------------------- |
| `src/lib/grading/` | Pure grade math. No React, Dexie or Supabase imports. |
| `src/db/`          | Dexie (IndexedDB) schema, repositories and hooks.     |
| `src/sync/`        | Outbox sync between Dexie and Supabase.               |
| `src/features/`    | One folder per screen.                                |
| `src/copy/id.ts`   | Every string the UI shows (Indonesian).               |
| `supabase/`        | SQL migrations and pgTAP row-level-security tests.    |
| `e2e/`             | Playwright tests for the main flows.                  |
