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

Without Supabase settings the app runs as a local-only guest app. To turn on accounts and sync:

1. Create a free project at supabase.com.
2. In the dashboard open SQL Editor, paste `supabase/migrations/0001_init.sql` and run it, then do the same with `0002_delete_account.sql`.
3. Authentication, URL Configuration: add `http://localhost:5173` (and later the deployed address) as a redirect URL.
4. Copy `.env.example` to `.env.local` and fill in the Project URL and the anon public key (Project Settings, API). Never commit `.env.local`, and never put the service-role key or the database password anywhere in this project.

The database rules are tested with `npm test` (`supabase/tests/rls.test.ts` runs the real SQL in an in-process Postgres). `supabase/tests/rls.test.sql` is the same check for `npx supabase test db`, which needs Docker.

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
