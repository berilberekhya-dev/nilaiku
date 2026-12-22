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

Without Neon settings the app is a local-only guest app. `npm run e2e` starts what it needs itself: two dev servers (guest-only, and one with a fake Neon address) and two production builds served with `vite preview` (without and with Neon settings) for the offline and security-header tests.

Browser tests run in Chrome (the one already installed) and in WebKit, the engine under every iPhone browser, as the stand-in for a real iPhone. Install WebKit once with `npx playwright install webkit`. Use `--workers=2` for the whole suite: with more browsers at once a laptop gets slow enough for tests to time out.

## Setting up accounts, sync and hosting

The database and the sign-in are [Neon](https://neon.com) (free: up to 100 projects, none paused for being unused). Step by step for a beginner, with the exact menu names: [docs/setup-neon-vercel.en.md](docs/setup-neon-vercel.en.md) (Bahasa Indonesia: [docs/setup-neon-vercel.id.md](docs/setup-neon-vercel.id.md)). In short:

1. Create a free Neon project, turn on Better Auth and the Data API (with "Use Neon Auth"), then paste [`neon/schema.sql`](neon/schema.sql) into the SQL Editor.
2. Put the **Data API URL** in `.env.local` as `VITE_NEON_DATA_API_URL`, and the **Auth URL** as `NEON_AUTH_URL` (copy `.env.example`). Both are public addresses. Never the connection string or a password.
3. Sign-in is an emailed six-digit code. Optional Google sign-in: add your own Google keys in Neon Auth, then set `VITE_GOOGLE_SIGN_IN=true`. The button stays hidden until then.
4. Host the built app on Vercel (`vercel.json` and `.env.production` are ready; no Vercel settings are needed). The app asks for sign-in through its own address `/neon-auth`, which a small function (`api/neon-auth.ts`, live) and the dev server (local) hand on to Neon Auth: Safari drops the cookies of another website, so asking Neon directly would not stay signed in on an iPhone. A plain Vercel rewrite does not work: Neon Auth turns away the `X-Forwarded-Host` header Vercel adds. Put the Auth URL at the top of that function, the Data API URL in `.env.production`, and the site's address in Neon's trusted domains.

Nothing is deployed or pushed from this repository until the owner says so.

## What is inside

| Path               | What                                                           |
| ------------------ | -------------------------------------------------------------- |
| `src/lib/grading/` | Pure grade math. No React, Dexie or Neon imports.              |
| `src/db/`          | Dexie (IndexedDB) schema, repositories, hooks, backup file.    |
| `src/sync/`        | Outbox sync between Dexie and the Neon Data API.               |
| `src/auth/`        | Neon Auth client, session, sign-in and sign-out.               |
| `src/features/`    | One folder per screen.                                         |
| `src/copy/id.ts`   | Every string the UI shows (Indonesian).                        |
| `neon/`            | The SQL file (tables, row rules) and its privacy tests.        |
| `docs/`            | Setup guides (English and Indonesian).                         |
| `e2e/`             | Playwright tests (flows, accessibility with axe, offline use). |

How it works in a few lines:

- Every change is written to the device and queued in an outbox. A sync engine uploads the queue (parents before children) and downloads what changed on the server; the server stamps its own time, so a wrong clock on a phone cannot reorder anything. Deletes are soft, so they sync and can be undone.
- Sync runs on start, every 30 seconds while the app is on screen and in use, when she comes back to it, when the connection returns, and shortly after a change. It rests while the app is hidden or untouched for 5 minutes, because Neon's free plan counts the hours its database is awake. There is no live push between devices (Neon's Realtime is still beta and does not support row-level security yet): a change on the phone reaches the laptop within about 30 seconds.
- A row the database turns down for good is flagged and skipped (not dropped), so one bad row never stops the rest. A server row this version cannot read is skipped too and shows up as a note in Settings, Akun.
- Rounding follows each course's own scale (two decimals by default; whole numbers too), and the needed-score advice agrees with the letter that is shown.

## Backups

Settings, Data: "Ekspor data (JSON)" saves everything in one file; "Impor data" reads it back, either merged into what is there or replacing it. The file is checked with the same schemas as data coming from the server and carries a `schemaVersion`. A backup from another account gets new row ids on import, so it can never collide with the old account's rows on the server.

## Checks

- Unit tests for the grade math (including property tests), the database, sync, backup, session handling and the copy tone.
- Browser flows on a phone size and a laptop size in Chrome, the sign-in screens against a fake Neon (the real Neon client code talks to it), offline use and the live security headers against production builds with and without Neon settings, an axe accessibility audit of every page and dialog in both themes, and the same flows in WebKit.
- Lighthouse on the production build (mobile profile): performance 90 to 100, accessibility 100.

Checked against a real Neon project (Singapore, Postgres 18) from this computer through the dev server's `/neon-auth` address and a local HTTPS build in WebKit: the real emailed code, sign-up and sign-in cookies, tokens, the row-level security with two accounts, two devices syncing within the 30-second round, "Hapus akun" (it removes the data and the sign-in record) and the live security headers.

Not checked from here: the function on Vercel itself (its code ran here behind a stand-in that adds Vercel's headers), that sign-in stays on a physical iPhone (Safari's cross-site cookie rules are not in Playwright's WebKit), and Google sign-in against real Google.
