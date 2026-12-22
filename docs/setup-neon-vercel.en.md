# Set up Nilaiku with Neon and Vercel

Nilaiku works without an account: everything stays on the phone or laptop. These steps add accounts, so the data is also kept in a database and shows up on every device. Everything here is free and needs no credit card. Plan about 30 minutes.

- **Neon** (<https://neon.com>) keeps the database and does the sign-in (the emailed code, and Google).
- **GitHub** keeps the code. **Vercel** puts the app on the internet.

**What you copy around.** Only two web addresses from Neon: the **Auth URL** and the **Data API URL**. They are public and safe to paste into a chat. Never share the _connection string_ (it starts with `postgresql://`), any password, or any key marked secret.

Neon changes the names of its menus now and then. If a name below is not on your screen, look for the same word nearby.

## 1. Create the Neon project

1. Sign up at <https://neon.com> (GitHub, Google or email all work).
2. **New Project**. Project name: `nilaiku`. Region: pick an **AWS** region close to you (Singapore if it is offered). Neon Auth only works on AWS regions. Leave the Postgres version as it is (it must be 18 or lower for the Data API). If the screen offers **Neon Auth** under the services, tick it.
3. **Create project**. You land on the project's Overview.

One Neon project is one app's database. The free plan allows up to 100 projects, and none of them is paused for being unused: a project's database falls asleep after 5 minutes without use and wakes up in a fraction of a second. Each free project has 1 GB of storage and 100 compute-hours a month; Nilaiku uses a tiny part of that.

## 2. Turn on sign-in and the Data API

Order matters: do this before step 3.

1. In the left menu open **Better Auth** and press **Enable Auth** (on some screens it is a toggle called **Managed Better Auth**). Then open **Settings**, **Better Auth** and make sure **Sign-up and Sign-in with Email** is on. Nilaiku only uses the emailed code; passwords are never used.
2. In the left menu open **Postgres database**, **Data API**. Make sure the branch is `production`, tick **Use Neon Auth** and **Grant public schema access**, then press **Enable Data API**.

## 3. Create the tables

1. **Postgres database**, **SQL Editor**. Branch `production`, database `neondb`.
2. Open the file [`neon/schema.sql`](../neon/schema.sql) from this project, copy all of it, paste it into the editor and press **Run**. If it says to turn on the Data API first, do step 2 and run it again. It is safe to run again.
3. Go back to **Data API** and press **Refresh schema cache** (the API only learns about new tables when you do).

## 4. Copy the two addresses

- **Auth URL**: **Settings**, **Better Auth**, **Project Info**. It looks like `https://ep-something.neonauth.us-east-2.aws.neon.tech/neondb/auth` and ends in `/auth`.
- **Data API URL**: **Data API**, the **API URL**. It looks like `https://ep-something.apirest.us-east-2.aws.neon.tech/neondb/rest/v1` and ends in `/rest/v1`.

## 5. Try it on your own computer

1. In the project folder, copy `.env.example` to `.env.local` (PowerShell: `Copy-Item .env.example .env.local`) and open it in Notepad.
2. Fill in the two addresses: `VITE_NEON_DATA_API_URL=` (the Data API URL) and `NEON_AUTH_URL=` (the Auth URL). Nothing else. Save.
3. `npm install`, then `npm run dev`, then open <http://localhost:5173>. Choose **Kirim kode ke email**, type your email, and type the six-digit code that arrives (look in spam too). You are in. Add a semester, wait a few seconds: the chip says **Tersinkron ✓**.
4. Open the app in a second browser (or a private window), sign in with the same email: the same data appears. This is the real test that sync works. Changes made on one device reach the other within about 30 seconds, or at once when you open the app.

`localhost` works without any extra setting because Neon allows it by default while you develop. Use Chrome or Edge for this local test: Safari does not keep sign-in cookies on a plain `http://localhost` address (the live `https` site works in Safari, which is the point of step 7.2).

## 6. Google sign-in (optional)

The button stays hidden until you do this.

1. Google Cloud Console (<https://console.cloud.google.com>): create a project, then **APIs & Services**, **OAuth consent screen** (External, fill in the app name and your email), then **Credentials**, **Create credentials**, **OAuth client ID**, type **Web application**.
2. Under **Authorized redirect URIs** add your Auth URL followed by `/callback/google`, for example `https://ep-something.neonauth.us-east-2.aws.neon.tech/neondb/auth/callback/google`.
3. Copy the **Client ID** and **Client secret**. In Neon: project **Settings**, **Auth**, **OAuth providers**: remove the Google entry that uses the shared keys, then **Add OAuth provider**, Google, and paste your Client ID and secret. (Neon's shared keys only work for testing: the Google screen would show Neon's name instead of Nilaiku.)
4. Set `VITE_GOOGLE_SIGN_IN=true` in `.env.local` (and later in Vercel).

While the Google consent screen is in _Testing_, only the email addresses you list as test users can sign in. Publish it when other people should use it.

## 7. GitHub and Vercel

1. **GitHub**: create a new empty repository under the account that should own it (no README, no .gitignore). Tell Claude the address, for example `https://github.com/berilberekhya-dev/nilaiku`. Claude then adds it as the remote and pushes (only after you say go).
2. **The sign-in address.** Sign-in goes through the app's own address (`/neon-auth`), because Safari on iPhone throws away cookies from another website. A small function, `api/neon-auth.ts`, hands those requests on to Neon (a plain rewrite does not work: Neon Auth turns away the `X-Forwarded-Host` header Vercel adds). Your Auth URL is written at the top of that file. Send Claude the Auth URL and Claude does this for you; for another project, change that line or set `NEON_AUTH_URL` in Vercel.
3. **Vercel** (<https://vercel.com>): sign up with GitHub, **Add New**, **Project**, pick the repository, **Import**.
   - Framework Preset: **Vite** (detected). Nothing to change.
   - **Environment Variables**: nothing is needed. The Data API URL is in `.env.production`, which the build reads (a variable `VITE_NEON_DATA_API_URL` set in Vercel would win over it). If you did step 6, add `VITE_GOOGLE_SIGN_IN` with `true`.
   - **Deploy**. You get an address like `https://nilaiku-xxxx.vercel.app`. If the plain name `nilaiku` was taken, Vercel adds something to it (here `nilaiku-eight`): use the address shown under **Settings**, **Domains**, not one you guessed.
   - **Settings**, **Deployment Protection**: switch **Vercel Authentication** off, or everyone who opens the app is first asked for a Vercel login.
4. **Back in Neon**: **Auth**, **Configuration**, **Domains** (or the project's **Settings**, **Auth** tab, trusted domains): add `https://nilaiku-xxxx.vercel.app` exactly, with `https://` and no slash at the end. Do not add `https://*.vercel.app`: it would trust every site on Vercel.
5. Every push to `main` redeploys. People who already have the app see a **Muat ulang** toast when a new version is ready.

Once the live site works you can switch off localhost access in Neon's Auth settings (Neon's production checklist suggests it) and turn it on again when you develop.

## 8. Put it on the phone

- Android (Chrome): open the address, menu, **Install app** (or **Pasang aplikasi**). Settings, then **Tentang** has the same hint.
- iPhone (Safari): open the address, **Share**, **Add to Home Screen**. Do this even if you only use it in the browser: Safari clears the data of websites that are not used for about a week, but not of apps on the Home Screen. Signing in keeps a copy on the server too.

## If something goes wrong

| What you see                                                              | What it means                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The SQL file says "Turn on the Data API first"                            | Do step 2 (Better Auth and Data API), then run the file again.                                                                                                                                                                                      |
| "Kodenya belum terkirim" or no code arrives                               | Look in spam. Neon's shared email sender is meant for testing and limited: wait a few minutes. For many users, add your own email provider in Neon's Auth settings.                                                                                 |
| "Terlalu sering meminta kode"                                             | Too many codes were asked for in a short time. Wait a few minutes.                                                                                                                                                                                  |
| Sending the code fails only on the live site, with "INVALID_ORIGIN" in it | The site address is missing in Neon's trusted domains (step 7.4).                                                                                                                                                                                   |
| Signed in, but the chip says "Belum tersinkron, coba lagi"                | The Data API address is wrong or empty, or **Refresh schema cache** was not pressed after the SQL (step 3). Also check Neon's usage: the free limits stop the database for the rest of the month when they are used up.                             |
| It works on the laptop but on the live site sign-in does nothing          | The Auth URL in `api/neon-auth.ts` (or `NEON_AUTH_URL` in Vercel) is wrong (step 7.2), or the site address is not in Neon's trusted domains. Redeploy after fixing it.                                                                              |
| Env variables changed in Vercel but nothing changed                       | In Vercel press **Redeploy**: the values are baked in when the app is built.                                                                                                                                                                        |
| "N data ... belum bisa dibaca" in Settings, Akun                          | Another device runs a newer version. Reload the app to get it.                                                                                                                                                                                      |
| After **Hapus akun** the email is still listed in Neon                    | **Hapus akun** removes all of a person's data and their sign-in record (checked on a real project). A test account made another way can stay in Neon's user list: look with `select * from neon_auth."user";` in the SQL Editor and delete the row. |
