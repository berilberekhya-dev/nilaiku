# Nilaiku setup: Supabase and Vercel (English)

Indonesian version: [setup-supabase-vercel.id.md](setup-supabase-vercel.id.md)

This takes about 30 minutes and everything here is free. The app already works without any of it (it keeps the data on the device). Supabase adds accounts and sync between phone and laptop, Vercel puts the app on a web address.

Dashboards change their menu names now and then. If a button is not where this guide says, look for the name in the search box of that dashboard.

## 1. Supabase

1. Go to <https://supabase.com> and sign in (with Geva's account). Choose **New project**.
   - Name: `nilaiku`.
   - Database password: let it generate one and keep it in a password manager. The app never needs it. Never paste it anywhere in this project or in a chat.
   - Region: the closest one (Singapore, `ap-southeast-1`). Plan: Free.
2. Open **SQL Editor**, then **New query**. Open the file `supabase/migrations/0001_init.sql` from this project, copy everything, paste it, and press **Run**. It should say it succeeded. Do the same with `supabase/migrations/0002_delete_account.sql`.
   This creates the tables and the rules that keep every student's rows private (row level security).
3. Open **Authentication**, then **URL Configuration**.
   - **Site URL**: `http://localhost:5173` for now (you change it in step 3.3 below).
   - **Redirect URLs**: add `http://localhost:5173/**`.
4. Get the two values the app needs. Press the **Connect** button at the top of the project page, or open **Project Settings**, then **API Keys**.
   - **Project URL**: looks like `https://abcdefgh.supabase.co`.
   - **Publishable key**: starts with `sb_publishable_`. Older projects call the same thing the `anon` public key, which starts with `eyJ` and also works.
   - Do **not** use the **secret** key or the **service_role** key. Those skip all privacy rules and must never be in this project.
5. In the project folder, copy `.env.example` to `.env.local` and fill it in:

   ```
   VITE_SUPABASE_URL=https://abcdefgh.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_xxxxxxxx
   VITE_GOOGLE_SIGN_IN=false
   ```

   (The variable is still called `ANON_KEY`; put the publishable key in it. The name `VITE_SUPABASE_PUBLISHABLE_KEY` works too.) `.env.local` is ignored by git, so it is never uploaded.

6. Run `npm run dev`, open <http://localhost:5173>, choose **Masuk dengan email**, and open the link in the email on the same device. Settings, then **Akun** should show you as signed in. Add a score on the phone browser and see it on the laptop within a few seconds.

7. Let the email carry a six-digit code too. This is needed on the iPhone: an app added to the Home Screen does not share storage with Safari, so the link in the email (which opens in Safari) cannot sign the app in, but typing the code can. Open **Authentication**, then **Emails**, then **Templates**, choose **Magic link**, and add this line to the message:

   ```html
   <p>Kode masuk: {{ .Token }}</p>
   ```

   The app's sign-in page then shows a box "Kode dari email".

Good to know:

- Supabase's built-in email sender only sends a few emails per hour. For daily use set up your own email sender (**Authentication**, then **Emails**, then **SMTP Settings**; a free plan of a transactional email service is enough) or use Google sign-in below.
- A free project is **paused after a week with almost no activity**. Nothing is lost: open the dashboard and press **Restore project** (works for a year). Using the app counts as activity.

## 2. Google sign-in (optional)

The button "Masuk dengan Google" only shows when `VITE_GOOGLE_SIGN_IN=true`.

1. Google Cloud Console (<https://console.cloud.google.com>): create a project, then **APIs & Services**, **OAuth consent screen** (External, app name Nilaiku, your email), then **Credentials**, **Create credentials**, **OAuth client ID**, type **Web application**.
   - **Authorized JavaScript origins**: `http://localhost:5173` and, later, your Vercel address.
   - **Authorized redirect URIs**: `https://<project-ref>.supabase.co/auth/v1/callback` (your Project URL plus `/auth/v1/callback`). This is Supabase's address, not the app's.
2. Supabase: **Authentication**, **Sign In / Providers** (or **Providers**), **Google**: switch it on and paste the **Client ID** and **Client Secret** from Google. They stay in Supabase and never go in this project.
3. Set `VITE_GOOGLE_SIGN_IN=true` in `.env.local` (and later in Vercel) and restart `npm run dev`.

If you press the button while Google is not switched on in Supabase you get a plain error page from Supabase ("provider is not enabled"). Switch it on first.

## 3. GitHub and Vercel

1. GitHub: create a new empty repository under the account that should own it (no README, no .gitignore). Tell Claude the address, for example `https://github.com/berilberekhya-dev/nilaiku`. Claude then adds it as the remote and pushes (this only happens after you say go).
2. Vercel (<https://vercel.com>): sign up with GitHub, then **Add New**, **Project**, pick the repository, **Import**.
   - Framework Preset: **Vite** (it is detected). Build command `npm run build`, output `dist`. Nothing to change.
   - **Environment Variables**: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` with the same values as in `.env.local`, and `VITE_GOOGLE_SIGN_IN` (`true` only if step 2 is done).
   - Press **Deploy**. You get an address like `https://nilaiku-xxxx.vercel.app`.
3. Back in Supabase, **Authentication**, **URL Configuration**:
   - **Site URL**: the Vercel address.
   - **Redirect URLs**: add `https://nilaiku-xxxx.vercel.app/**` (keep the localhost one for development).
   - If you use Google, add the Vercel address to **Authorized JavaScript origins** in Google Cloud too.
4. Every push to `main` redeploys. People who already have the app see a toast **Muat ulang** when a new version is ready.

## 4. Put it on the phone

- Android (Chrome): open the address, menu, **Install app** (or **Pasang aplikasi**). Settings, then **Tentang** has the same hint.
- iPhone (Safari): open the address, **Share**, **Add to Home Screen**. Do this even if you only use it in the browser: Safari clears the data of websites that are not used for about a week, but not of apps on the Home Screen. Signing in keeps a copy on the server too.

## If something goes wrong

| What you see                                                                                   | What it means                                                                                                                                                      |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The email link opens `localhost` or says "redirect URL not allowed"                            | The address is missing in **Redirect URLs**, or **Site URL** is still `localhost`.                                                                                 |
| "Invalid API key" or a blank sync chip                                                         | The two values in `.env.local` (or in Vercel) are wrong or empty. In Vercel, change variables and then **Redeploy**: they are baked in at build time.              |
| "Unsupported provider: provider is not enabled"                                                | Google is not switched on in Supabase (section 2, step 2).                                                                                                         |
| The chip says "Belum tersinkron, coba lagi"                                                    | No connection, or the project is paused (restore it in the dashboard). Your data is safe on the device.                                                            |
| Sign-in and sync fail only on the live site, and the browser console says "Refused to connect" | The security headers in `vercel.json` only allow `*.supabase.co`. If your Supabase project has a domain of its own, add it to `connect-src` in that file and push. |
| "N data ... belum bisa dibaca" in Settings, Akun                                               | Another device runs a newer version. Reload the app to get it.                                                                                                     |
