# Nilaiku

A grade tracker for Indonesian university students. Each course has weighted components and items, and the app shows the current and projected grade, the score needed for a target letter, IPS and IPK. Works offline, installs as a PWA, and syncs between devices.

## Run it

```sh
npm install
npm run dev       # http://localhost:5173
npm test          # unit tests (Vitest)
npm run e2e       # browser tests (Playwright, uses the Chrome that is already installed)
npm run lint
npm run build     # type check, then the production build in dist/
npm run preview   # serve dist/ locally (this is where the service worker runs)
```

`npm run e2e` starts what it needs itself: two dev servers (one guest-only, one with a fake Supabase address) and a build served with `vite preview` for the offline tests.

## Accounts and sync (Supabase)

Without Supabase settings the app runs as a local-only guest app. To turn on accounts and sync:

1. Create a free project at supabase.com.
2. In the dashboard open SQL Editor, paste `supabase/migrations/0001_init.sql` and run it, then do the same with `0002_delete_account.sql`.
3. Authentication, URL Configuration: add `http://localhost:5173` (and later the deployed address) as a redirect URL.
4. Copy `.env.example` to `.env.local` and fill in the Project URL and the anon public key (Project Settings, API). Never commit `.env.local`, and never put the service-role key or the database password anywhere in this project.

The database rules are tested with `npm test` (`supabase/tests/rls.test.ts` runs the real SQL in an in-process Postgres). `supabase/tests/rls.test.sql` is the same check for `npx supabase test db`, which needs Docker.

Supabase's built-in email sender only allows a few magic-link emails per hour. For real use either add your own SMTP server (Authentication, SMTP Settings) or turn on Google sign-in below.

### Google sign-in (optional)

The "Masuk dengan Google" button only shows when `VITE_GOOGLE_SIGN_IN=true`.

1. Google Cloud Console, APIs and Services, Credentials: create an OAuth client ID of type Web application. Add `https://<your-project>.supabase.co/auth/v1/callback` as an authorized redirect URI.
2. Supabase, Authentication, Providers, Google: switch it on and paste the client ID and secret there (they stay in Supabase, not in this project).
3. Put `VITE_GOOGLE_SIGN_IN=true` in `.env.local` (and in the host's environment variables when deployed).

## Publishing (Vercel)

Nothing is deployed from this repository until the owner says so. When that day comes:

1. Push the repository to GitHub and import it in Vercel (framework preset: Vite, build command `npm run build`, output directory `dist`). `vercel.json` already sends every path to `index.html` and keeps `sw.js` from being cached.
2. Add the environment variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and, if Google is set up, `VITE_GOOGLE_SIGN_IN` in the Vercel project settings.
3. In Supabase, Authentication, URL Configuration, add the Vercel address as a redirect URL (and make it the Site URL).
4. Open the address on a phone: Chrome offers "Pasang aplikasi" (and Settings, Tentang explains the steps on iPhone).

The service worker caches the whole app on the first visit, so the site opens offline with the last synced data. A new version is offered with a toast ("Muat ulang") and never forced.

## Backups

Settings, Data: "Ekspor data (JSON)" saves everything in one file; "Impor data" reads it back, either merged into what is there or replacing it. The file layout is checked with the same Zod schemas as data coming from the server, and it carries a `schemaVersion`.

## Where things live

| Path               | What                                                           |
| ------------------ | -------------------------------------------------------------- |
| `src/lib/grading/` | Pure grade math. No React, Dexie or Supabase imports.          |
| `src/db/`          | Dexie (IndexedDB) schema, repositories, hooks, backup file.    |
| `src/sync/`        | Outbox sync between Dexie and Supabase.                        |
| `src/auth/`        | Supabase client, session, sign-in and sign-out.                |
| `src/features/`    | One folder per screen.                                         |
| `src/copy/id.ts`   | Every string the UI shows (Indonesian).                        |
| `supabase/`        | SQL migrations and pgTAP row-level-security tests.             |
| `e2e/`             | Playwright tests (flows, accessibility with axe, offline use). |

## Checks that were run

- Unit tests (grade math with property tests, database, sync, backup) and Playwright flows on phone and laptop sizes.
- axe accessibility audit of every page and dialog in both themes: no serious or critical problems.
- Lighthouse on the production build, mobile profile: performance 90 to 100, accessibility 100, best practices 100.
