import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import { outboxCount } from './helpers';

// Runs against a second copy of the app that has Supabase settings, with every Supabase request
// answered here. It checks the screens and what the app sends; the real database is checked
// by the security tests and by a live run with a real project.

const API = 'http://localhost:54321';
const USER = { id: '44444444-4444-4444-8444-444444444444', email: 'tes@example.com' };
const CODE = '123456'; // the code the fake email carries
const OTHER = { id: '55555555-5555-4555-8555-555555555555', email: 'lain@example.com' };
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

/** The signed-in user as the fake server describes them; a Google sign-in brings her name. */
const authUser = (name?: string) => ({
  ...USER,
  aud: 'authenticated',
  app_metadata: {},
  user_metadata: name ? { full_name: name } : {},
  created_at: '2026-01-01T00:00:00Z',
});

interface Backend {
  failWrites: boolean;
  /** What a renewal of the login does: fine is not needed here, only the two ways it can fail. */
  refresh: 'unreachable' | 'revoked' | null;
  posts: { table: string; rows: Record<string, unknown>[] }[];
  otps: string[];
  verifies: { email: string; token: string }[];
  rpcs: string[];
}

async function mockBackend(page: Page): Promise<Backend> {
  const backend: Backend = {
    failWrites: false,
    refresh: null,
    posts: [],
    otps: [],
    verifies: [],
    rpcs: [],
  };
  const json = (route: Route, status: number, body: unknown) =>
    route.fulfill({
      status,
      headers: { ...CORS, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const { pathname } = new URL(req.url());
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (pathname === '/auth/v1/token') {
      if (backend.refresh === 'unreachable') return route.abort('internetdisconnected');
      return json(route, 400, {
        error: 'invalid_grant',
        error_description: 'Invalid Refresh Token: Already Used',
      });
    }
    if (pathname === '/auth/v1/user') return json(route, 200, authUser());
    if (pathname === '/auth/v1/verify') {
      backend.verifies.push(req.postDataJSON());
      if (req.postDataJSON().token !== CODE)
        return json(route, 403, { msg: 'Token has expired or is invalid' });
      return json(route, 200, {
        access_token: 'a.b.c',
        refresh_token: 'refresh',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: authUser(),
      });
    }
    if (pathname === '/auth/v1/otp') {
      backend.otps.push(req.postDataJSON().email);
      return json(route, 200, {});
    }
    if (pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers: CORS });
    if (pathname === '/rest/v1/rpc/delete_my_account') {
      backend.rpcs.push('delete_my_account');
      return route.fulfill({ status: 204, headers: CORS });
    }
    if (pathname.startsWith('/rest/v1/')) {
      const table = pathname.split('/').pop()!;
      if (req.method() === 'GET') return json(route, 200, []);
      if (backend.failWrites) return json(route, 500, { message: 'boom' });
      backend.posts.push({ table, rows: req.postDataJSON() });
      return json(route, 201, []);
    }
    return json(route, 404, {});
  });
  return backend;
}

/** Makes the app believe this account is signed in (supabase-js reads its session from storage). */
function signIn(page: Page) {
  const session = {
    access_token: 'a.b.c',
    refresh_token: 'refresh',
    token_type: 'bearer',
    expires_in: 86400,
    expires_at: Math.floor(Date.now() / 1000) + 86400,
    user: {
      ...USER,
      aud: 'authenticated',
      app_metadata: {},
      user_metadata: {},
      created_at: '2026-01-01T00:00:00Z',
    },
  };
  return page.addInitScript(
    (s) => localStorage.setItem('sb-localhost-auth-token', JSON.stringify(s)),
    session,
  );
}

/** Puts a login into this browser's storage right now (the page must already be on the app's address). */
function storeSession(page: Page, expiresInSeconds: number, user = USER) {
  return page.evaluate(
    ([seconds, u]) => {
      const expires = Math.floor(Date.now() / 1000) + (seconds as number);
      localStorage.setItem(
        'sb-localhost-auth-token',
        JSON.stringify({
          access_token: 'a.b.c',
          refresh_token: 'refresh',
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: expires,
          user: {
            ...(u as object),
            aud: 'authenticated',
            app_metadata: {},
            user_metadata: {},
            created_at: '2026-01-01T00:00:00Z',
          },
        }),
      );
    },
    [expiresInSeconds, user] as const,
  );
}

/** The header chip exists twice (phone header and desktop bar); this finds the one on screen. */
const chip = (page: Page, text: string) => page.locator(`text=${text} >> visible=true`);

async function finishOnboarding(page: Page) {
  await page.getByLabel('Namamu').fill('Tes');
  await page.getByRole('button', { name: 'Lanjut' }).click();
  await page.getByRole('button', { name: 'Lewati' }).click();
  await page.getByRole('button', { name: 'Mulai kosong' }).click();
  await page.getByRole('button', { name: 'Ke Beranda' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Selamat');
}

test('a new visitor meets the sign-in page first and can still try the app as a guest', async ({
  page,
}) => {
  await mockBackend(page);
  await page.goto('/');
  await expect(page).toHaveURL((u) => u.pathname === '/masuk');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nilaiku');
  await page.getByRole('button', { name: 'Coba dulu tanpa akun' }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/mulai');
});

test('the magic link: checks the address, sends it, and says to look in the email', async ({
  page,
}) => {
  const backend = await mockBackend(page);
  await page.goto('/masuk');
  await page.getByLabel('Email').fill('bukan-email');
  await page.getByRole('button', { name: 'Masuk dengan email' }).click();
  await expect(page.getByText('Isi alamat email yang benar ya')).toBeVisible();
  await page.getByLabel('Email').fill('geva@example.com');
  await page.getByRole('button', { name: 'Masuk dengan email' }).click();
  await expect(page.getByRole('heading', { name: 'Cek emailmu!' })).toBeVisible();
  await expect(page.getByText('geva@example.com')).toBeVisible();
  expect(backend.otps).toEqual(['geva@example.com']);
});

test('signed in: the chip says synced, and sign-out warns about changes that are still waiting', async ({
  page,
}) => {
  const backend = await mockBackend(page);
  await signIn(page);
  await page.goto('/');
  await expect(page).toHaveURL((u) => u.pathname === '/mulai'); // a new account still has to onboard
  await finishOnboarding(page);
  await expect(chip(page, 'Tersinkron ✓')).toBeVisible();
  expect(backend.posts.some((p) => p.table === 'profiles' && p.rows[0]!.user_id === USER.id)).toBe(
    true,
  );

  // the connection to the server fails: the change stays on the device and says so
  backend.failWrites = true;
  await page.evaluate(() =>
    (
      window as unknown as {
        nilaiku: { createSemester: (i: { name: string }) => Promise<unknown> };
      }
    ).nilaiku.createSemester({ name: 'Belum terkirim' }),
  );
  await expect(chip(page, 'Belum tersinkron, coba lagi')).toBeVisible({ timeout: 10_000 });

  await page.getByRole('link', { name: 'Pengaturan' }).click();
  await expect(page.getByText('Masuk sebagai tes@example.com')).toBeVisible();
  await page.getByRole('button', { name: 'Keluar', exact: true }).click();
  await expect(page.getByText(/Masih ada \d+ perubahan yang belum tersinkron/)).toBeVisible();
  await page.getByRole('button', { name: 'Keluar saja' }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/masuk');
});

test('guest data is offered to the new account, and goes up under the account id', async ({
  page,
}) => {
  const backend = await mockBackend(page);
  await page.goto('/masuk');
  await page.getByRole('button', { name: 'Coba dulu tanpa akun' }).click();
  await page.getByLabel('Namamu').fill('Tamu');
  await page.getByRole('button', { name: 'Lanjut' }).click();
  await page.getByRole('button', { name: 'Lewati' }).click();
  await page.getByRole('button', { name: 'Pakai contoh' }).click();
  await page.getByRole('button', { name: 'Ke Beranda' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tamu');

  await signIn(page); // from now on the app finds a session, as after clicking the email link
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Simpan data contoh ke akunmu?' })).toBeVisible();
  await page.getByRole('button', { name: 'Simpan ke akun' }).click();
  await expect(chip(page, 'Tersinkron ✓')).toBeVisible();
  const semesters = backend.posts.filter((p) => p.table === 'semesters').flatMap((p) => p.rows);
  expect(semesters.map((r) => r.name)).toContain('Contoh: Semester 1');
  expect(semesters.every((r) => r.user_id === USER.id)).toBe(true);
});

test('deleting the account needs the word HAPUS and ends back at the sign-in page', async ({
  page,
}) => {
  const backend = await mockBackend(page);
  await signIn(page);
  await page.goto('/');
  await finishOnboarding(page);
  await page.getByRole('link', { name: 'Pengaturan' }).click();
  await page.getByRole('button', { name: 'Hapus akun' }).click();
  const confirm = page.getByRole('button', { name: 'Hapus akun' }).last();
  await expect(confirm).toBeDisabled();
  await page.getByLabel('Ketik HAPUS untuk melanjutkan').fill('HAPUS');
  await confirm.click();
  await expect(page).toHaveURL((u) => u.pathname === '/masuk');
  expect(backend.rpcs).toEqual(['delete_my_account']);
});

test('the sign-in page has no serious or critical accessibility problems', async ({ page }) => {
  await mockBackend(page);
  await page.goto('/masuk');
  await expect(page.getByRole('button', { name: 'Masuk dengan email' })).toBeVisible();
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity,
      ),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
  ).toEqual([]);
});

test('the Google button hands over to Google through Supabase', async ({ page }) => {
  await mockBackend(page);
  // the page leaves for Google: answer the hand-over ourselves and see what was asked
  await page.route(`${API}/auth/v1/authorize*`, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Google</p>' }),
  );
  await page.goto('/masuk');
  const asked = page.waitForRequest((r) => r.url().includes('/auth/v1/authorize'));
  await page.getByRole('button', { name: 'Masuk dengan Google' }).click();
  const url = new URL((await asked).url());
  expect(url.searchParams.get('provider')).toBe('google');
  expect(url.searchParams.get('redirect_to')).toBe('http://localhost:5174/');
});

// ---- what happens to the data she entered as a guest when she signs in ----

async function guestWithSample(page: Page) {
  await page.goto('/masuk');
  await page.getByRole('button', { name: 'Coba dulu tanpa akun' }).click();
  await page.getByLabel('Namamu').fill('Tes');
  await page.getByRole('button', { name: 'Lanjut' }).click();
  await page.getByRole('button', { name: 'Lewati' }).click();
  await page.getByRole('button', { name: 'Pakai contoh' }).click();
  await page.getByRole('button', { name: 'Ke Beranda' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Selamat');
}

/** How many live semesters still belong to the guest on this device. */
const guestSemesters = (page: Page) =>
  page.evaluate(async () => {
    const api = (
      window as unknown as {
        nilaiku: {
          db: { semesters: { toArray(): Promise<{ userId: string; deletedAt: unknown }[]> } };
        };
      }
    ).nilaiku;
    return (await api.db.semesters.toArray()).filter((r) => r.userId === 'guest' && !r.deletedAt)
      .length;
  });

async function signInOverGuestData(page: Page) {
  const backend = await mockBackend(page);
  await guestWithSample(page);
  await signIn(page);
  await page.reload();
  const dialog = page.getByRole('dialog', { name: 'Simpan data contoh ke akunmu?' });
  await expect(dialog).toBeVisible();
  return { backend, dialog };
}

test('closing the "save your data?" question does not delete anything, it asks again next time', async ({
  page,
}) => {
  const { dialog } = await signInOverGuestData(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(await guestSemesters(page)).toBe(1);

  await page.reload();
  await expect(dialog).toBeVisible(); // still undecided
  expect(await guestSemesters(page)).toBe(1);
});

test('throwing the guest data away needs a second, clear yes', async ({ page }) => {
  const { dialog } = await signInOverGuestData(page);
  await dialog.getByRole('button', { name: 'Tidak usah' }).click();
  await expect(dialog.getByText('Yakin dibuang?')).toBeVisible();
  expect(await guestSemesters(page)).toBe(1); // nothing is gone yet

  await dialog.getByRole('button', { name: 'Kembali' }).click();
  await expect(dialog.getByRole('button', { name: 'Simpan ke akun' })).toBeVisible();

  await dialog.getByRole('button', { name: 'Tidak usah' }).click();
  await dialog.getByRole('button', { name: 'Ya, buang' }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => guestSemesters(page)).toBe(0);
});

test('"Simpan ke akun" moves the guest data to the account and uploads it', async ({ page }) => {
  const { backend, dialog } = await signInOverGuestData(page);
  await dialog.getByRole('button', { name: 'Simpan ke akun' }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => guestSemesters(page)).toBe(0);
  await expect
    .poll(() =>
      backend.posts.some((p) => p.table === 'semesters' && p.rows[0]!.user_id === USER.id),
    )
    .toBe(true);
});

// ---- reopening the app while signed in ----

test('signed in and onboarded: reloading a page keeps you on it, without waiting for the server', async ({
  page,
}) => {
  await mockBackend(page);
  await page.goto('/masuk');
  await storeSession(page, 86400);
  await page.goto('/');
  await finishOnboarding(page);
  await page.goto('/nilai');
  await expect(page.getByRole('heading', { level: 1, name: 'Nilai' })).toBeVisible();

  // a slow connection: every answer from the server takes 4 seconds
  await page.route(`${API}/**`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 4000));
    await route.fallback();
  });
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Nilai' })).toBeVisible({
    timeout: 2500,
  });
  await expect(page).toHaveURL((u) => u.pathname === '/nilai');
});

test('the login could not be renewed because the connection is down: the app still opens with her data', async ({
  page,
}) => {
  const backend = await mockBackend(page);
  await page.goto('/masuk');
  await storeSession(page, 86400);
  await page.goto('/');
  await finishOnboarding(page);
  await page.evaluate(async () => {
    const api = (window as unknown as { nilaiku: { createSemester(i: object): Promise<unknown> } })
      .nilaiku;
    await api.createSemester({ name: 'Semester Offline' });
  });

  // an hour later, no internet: the saved login has expired and cannot be renewed
  backend.refresh = 'unreachable';
  await storeSession(page, -3600);
  await page.goto('/nilai');
  await expect(page.getByRole('link', { name: /Semester Offline/ })).toBeVisible();
  await expect(page).toHaveURL((u) => u.pathname === '/nilai');
});

// ---- a login that ends on its own (revoked on another device, account deleted) ----

/** The rows of a table on this device, counted through the app's own database handle. */
const countRows = async (page: Page, table: 'semesters' | 'profiles') => {
  await page.waitForFunction(() => 'nilaiku' in window);
  return page.evaluate(
    (name) =>
      (
        window as unknown as { nilaiku: { db: Record<string, { count(): Promise<number> }> } }
      ).nilaiku.db[name]!.count(),
    table,
  );
};

async function signedInAndOnboarded(page: Page) {
  const backend = await mockBackend(page);
  await page.goto('/masuk');
  await storeSession(page, 86400);
  await page.goto('/');
  await finishOnboarding(page);
  return backend;
}

test('a login revoked elsewhere, with everything uploaded: this device is cleared like after a sign-out', async ({
  page,
}) => {
  const backend = await signedInAndOnboarded(page);
  await expect.poll(() => outboxCount(page)).toBe(0); // the profile is on the server

  backend.refresh = 'revoked';
  await storeSession(page, -3600);
  await page.goto('/nilai');
  await expect(page).toHaveURL((u) => u.pathname === '/masuk');
  await expect.poll(() => countRows(page, 'profiles')).toBe(0);
});

test('a login revoked elsewhere, with changes not uploaded yet: they stay, and the next sign-in asks about them', async ({
  page,
}) => {
  const backend = await signedInAndOnboarded(page);
  await expect.poll(() => outboxCount(page)).toBe(0);

  backend.failWrites = true;
  await page.evaluate(async () => {
    const api = (window as unknown as { nilaiku: { createSemester(i: object): Promise<unknown> } })
      .nilaiku;
    await api.createSemester({ name: 'Belum terkirim' });
  });
  backend.refresh = 'revoked';
  await storeSession(page, -3600);
  await page.goto('/nilai');
  await expect(page).toHaveURL((u) => u.pathname === '/masuk');
  expect(await countRows(page, 'semesters')).toBe(1); // nothing was thrown away

  // someone signs in on this device: the leftover change is offered to them, not lost
  backend.failWrites = false;
  backend.refresh = null;
  await storeSession(page, 86400, OTHER);
  await page.goto('/');
  const dialog = page.getByRole('dialog', { name: 'Simpan data contoh ke akunmu?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Simpan ke akun' }).click();
  await expect
    .poll(() =>
      backend.posts.some(
        (p) =>
          p.table === 'semesters' &&
          p.rows[0]!.user_id === OTHER.id &&
          p.rows[0]!.name === 'Belum terkirim',
      ),
    )
    .toBe(true);
});

// ---- coming back from the sign-in (the address says how it went) ----

test('a magic link that has expired brings her back to the sign-in page with a kind message', async ({
  page,
}) => {
  await mockBackend(page);
  await page.goto(
    '/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
  );
  await expect(page).toHaveURL((u) => u.pathname === '/masuk' && u.hash === '');
  await expect(page.getByRole('alert')).toContainText('Tautan masuknya sudah kedaluwarsa');
  await expect(page.getByRole('button', { name: 'Masuk dengan email' })).toBeVisible();
});

test('cancelling at Google says it was cancelled, and she can try again', async ({ page }) => {
  await mockBackend(page);
  await page.goto('/?error=access_denied&error_description=User+denied+access');
  await expect(page).toHaveURL((u) => u.pathname === '/masuk' && u.search === '');
  await expect(page.getByRole('alert')).toContainText('Masuk dibatalkan');
  await expect(page.getByRole('button', { name: 'Masuk dengan Google' })).toBeVisible();
});

test('coming back from Google with a session signs her in, and her Google name is the nickname to start with', async ({
  page,
}) => {
  await mockBackend(page);
  await page.route(`${API}/auth/v1/user`, (route) =>
    route.fulfill({
      status: 200,
      headers: { ...CORS, 'content-type': 'application/json' },
      body: JSON.stringify(authUser('Geva Putri Anindita')),
    }),
  );
  await page.goto(
    '/#access_token=a.b.c&refresh_token=refresh&expires_in=3600&token_type=bearer&provider_token=g',
  );
  await expect(page).toHaveURL((u) => u.pathname === '/mulai' && u.hash === '');
  await expect(page.getByLabel('Namamu')).toHaveValue('Geva');
});

// ---- the six-digit code: the way in for the app on an iPhone Home Screen ----

test('the code from the email signs her in without opening the link', async ({ page }) => {
  const backend = await mockBackend(page);
  await page.goto('/masuk');
  await page.getByLabel('Email').fill('tes@example.com');
  await page.getByRole('button', { name: 'Masuk dengan email' }).click();
  await expect(page.getByRole('heading', { name: 'Cek emailmu!' })).toBeVisible();

  await page.getByLabel('Kode dari email').fill('999999');
  await page.getByRole('button', { name: 'Masuk dengan kode' }).click();
  await expect(page.getByRole('alert')).toContainText('Kodenya belum cocok');

  await page.getByLabel('Kode dari email').fill(CODE);
  await page.getByRole('button', { name: 'Masuk dengan kode' }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/mulai'); // a new account still has to onboard
  expect(backend.verifies.at(-1)).toMatchObject({ email: 'tes@example.com', token: CODE });
});
