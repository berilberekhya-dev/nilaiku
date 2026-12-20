# Nilaiku

A grade tracker for Indonesian university students (Bahasa Indonesia: [README.id.md](README.id.md)). Each course has weighted components and items, and the app shows the current and projected grade, the score needed for a target letter, IPS and IPK. It works offline, installs as an app (PWA), and syncs between devices once you sign in.

- Local first: everything is saved on the device at once (IndexedDB). Accounts and sync are optional.
- Private by design: every row belongs to one account and the database refuses to show it to anyone else (row level security, tested).
- Playful: Selly the cell, count-up numbers, confetti, and a small play room for breaks.

## Run it

```sh
npm install
npm run dev       # http://localhost:5173
npm test          # unit tests (Vitest)
npm run e2e       # browser tests (Playwright)
npm run lint
npm run build     # type check, then the production build in dist/
npm run preview   # serve dist/ locally (this is where the service worker runs)
```

Without Supabase settings the app is a local-only guest app. `npm run e2e` starts what it needs itself: two dev servers (guest-only, and one with a fake Supabase address) and a production build served with `vite preview` for the offline tests.

Browser tests run in Chrome (the one already installed) and in WebKit, the engine under every iPhone browser, as the stand-in for a real iPhone. Install WebKit once with `npx playwright install webkit`.

## Setting up accounts, sync and hosting

Step by step, with the exact menu names: [docs/setup-supabase-vercel.en.md](docs/setup-supabase-vercel.en.md) (Bahasa Indonesia: [docs/setup-supabase-vercel.id.md](docs/setup-supabase-vercel.id.md)). In short:

1. Create a free Supabase project and run `supabase/migrations/0001_init.sql`, then `0002_delete_account.sql`, in its SQL editor.
2. Put the **Project URL** and the **publishable key** (the old name is the `anon` public key) in `.env.local` (copy `.env.example`). Never the secret or service_role key, and never the database password.
3. Optional Google sign-in: switch on the Google provider in Supabase, then set `VITE_GOOGLE_SIGN_IN=true`. The button stays hidden until then.
4. Host the built app anywhere that serves static files; `vercel.json` is ready for Vercel (every path goes to `index.html`, `sw.js` is never cached, and the browser security headers are set). Add the host's address to the Supabase redirect URLs.

Nothing is deployed or pushed from this repository until the owner says so.

## What is inside

| Path               | What                                                           |
| ------------------ | -------------------------------------------------------------- |
| `src/lib/grading/` | Pure grade math. No React, Dexie or Supabase imports.          |
| `src/db/`          | Dexie (IndexedDB) schema, repositories, hooks, backup file.    |
| `src/sync/`        | Outbox sync between Dexie and Supabase.                        |
| `src/auth/`        | Supabase client, session, sign-in and sign-out.                |
| `src/features/`    | One folder per screen.                                         |
| `src/copy/id.ts`   | Every string the UI shows (Indonesian).                        |
| `supabase/`        | SQL migrations and row-level-security tests.                   |
| `docs/`            | Setup guides (English and Indonesian).                         |
| `e2e/`             | Playwright tests (flows, accessibility with axe, offline use). |

How it works in a few lines:

- Every change is written to the device and queued in an outbox. A sync engine uploads the queue (parents before children) and downloads what changed on the server; the server stamps its own time, so a wrong clock on a phone cannot reorder anything. Deletes are soft, so they sync and can be undone.
- A row the database turns down for good is flagged and skipped (not dropped), so one bad row never stops the rest. A server row this version cannot read is skipped too and shows up as a note in Settings, Akun.
- Rounding follows each course's own scale (two decimals by default; whole numbers too), and the needed-score advice agrees with the letter that is shown.

## Backups

Settings, Data: "Ekspor data (JSON)" saves everything in one file; "Impor data" reads it back, either merged into what is there or replacing it. The file is checked with the same schemas as data coming from the server and carries a `schemaVersion`. A backup from another account gets new row ids on import, so it can never collide with the old account's rows on the server.

## Checks

- Unit tests for the grade math (including property tests), the database, sync, backup, session handling and the copy tone.
- Browser flows on a phone size and a laptop size in Chrome, the sign-in screens against a fake Supabase, offline use against the production build, an axe accessibility audit of every page and dialog in both themes, and the same flows in WebKit.
- Lighthouse on the production build (mobile profile): performance 90 to 100, accessibility 100.

Not checked from here: a real Supabase project (two devices syncing, the real email link, real row-level security via `supabase test db`, which needs Docker), Google sign-in against real Google, and a physical iPhone.
