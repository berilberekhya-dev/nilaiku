import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import { outboxCount } from './helpers';

// Runs against a second copy of the app that has Neon settings, with every request to Neon
// answered here: sign-in (through the app's own /neon-auth address, as on the live site) and the
// Data API. It checks the screens and what the app sends; the real service is checked by a live
// run with a real Neon project.

const API = 'http://localhost:54321'; // the Data API host, never reached
const REST_PATH = '/neondb/rest/v1';
const USER = { id: '44444444-4444-4444-8444-444444444444', email: 'tes@example.com' };
const OTHER = { id: '55555555-5555-4555-8555-555555555555', email: 'lain@example.com' };
const CODE = '123456'; // the code the fake email carries

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
/** What the Data API checks: Neon Auth's token for this user (the fake does not sign it). */
const jwt = (sub: string) => {
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub, role: 'authenticated', iat: now, exp: now + 900 })}.x`;
};

interface Who {
  id: string;
  email: string;
  name?: string;
}

interface Backend {
  /** Who the sign-in service says is signed in (its cookie, in effect). */
  session: Who | null;
  /** The session a return from Google brings (asked for with the verifier in the address). */
  googleReturn: Who | null;
  /** "Who is signed in?" and "sign me out" fail like a dropped connection. */
  offline: boolean;
  /** Asking for a code gets "too many requests". */
  tooMany: boolean;
  failWrites: boolean;
  codes: string[];
  verifies: { email: string; otp: string }[];
  social: Record<string, unknown>[];
  signOuts: number;
  posts: { table: string; rows: Record<string, unknown>[] }[];
  /** The Authorization header of every Data API request. */
  tokens: (string | undefined)[];
  rpcs: string[];
}

async function mockBackend(page: Page): Promise<Backend> {
  const backend: Backend = {
    session: null,
    googleReturn: null,
    offline: false,
    tooMany: false,
    failWrites: false,
    codes: [],
    verifies: [],
    social: [],
    signOuts: 0,
    posts: [],
    tokens: [],
    rpcs: [],
  };
  const json = (route: Route, status: number, body: unknown, headers: object = {}) =>
    route.fulfill({
      status,
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  const stamp = '2026-01-01T00:00:00.000Z';
  const userOf = (w: Who) => ({
    id: w.id,
    email: w.email,
    name: w.name ?? '',
    emailVerified: true,
    image: null,
    createdAt: stamp,
    updatedAt: stamp,
  });

  // sign-in, as Neon Auth answers it (Better Auth underneath), reached through the app's own address
  await page.route('**/neon-auth/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/neon-auth/, '');
    if (path === '/get-session') {
      if (backend.offline) return route.abort('internetdisconnected');
      if (url.searchParams.has('neon_auth_session_verifier') && backend.googleReturn) {
        backend.session = backend.googleReturn;
      }
      const who = backend.session;
      if (!who) return json(route, 200, null);
      return json(
        route,
        200,
        {
          session: {
            id: 'session-1',
            token: 'opaque-session-token',
            userId: who.id,
            expiresAt: '2099-01-01T00:00:00.000Z',
            createdAt: stamp,
            updatedAt: stamp,
          },
          user: userOf(who),
        },
        { 'set-auth-jwt': jwt(who.id) },
      );
    }
    if (path === '/email-otp/send-verification-otp') {
      if (backend.tooMany) {
        return json(route, 429, { code: 'RATE_LIMITED', message: 'Too many requests' });
      }
      backend.codes.push(req.postDataJSON().email);
      return json(route, 200, { success: true });
    }
    if (path === '/sign-in/email-otp') {
      const body = req.postDataJSON() as { email: string; otp: string };
      backend.verifies.push(body);
      if (body.otp !== CODE)
        return json(route, 400, { code: 'INVALID_OTP', message: 'Invalid OTP' });
      backend.session = { ...USER, email: body.email };
      return json(route, 200, { token: 'opaque-session-token', user: userOf(backend.session) });
    }
    if (path === '/sign-in/social') {
      backend.social.push(req.postDataJSON());
      return json(route, 200, { url: `${API}/google`, redirect: true });
    }
    if (path === '/sign-out') {
      if (backend.offline) return route.abort('internetdisconnected');
      backend.session = null;
      backend.signOuts++;
      return json(route, 200, { success: true });
    }
    return json(route, 404, {});
  });

  // the Data API, which only ever sees the token
  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const { pathname } = new URL(req.url());
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': '*',
      'access-control-allow-headers': req.headers()['access-control-request-headers'] ?? '*',
    };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (pathname === '/google') {
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Google</p>' });
    }
    backend.tokens.push(req.headers()['authorization']);
    if (pathname === `${REST_PATH}/rpc/delete_my_account`) {
      backend.rpcs.push('delete_my_account');
      return route.fulfill({ status: 204, headers: cors });
    }
    if (pathname.startsWith(`${REST_PATH}/`)) {
      const table = pathname.split('/').pop()!;
      if (req.method() === 'GET') return json(route, 200, [], cors);
      if (backend.failWrites) return json(route, 500, { message: 'boom' }, cors);
      backend.posts.push({ table, rows: req.postDataJSON() });
      return json(route, 201, [], cors);
    }
    return json(route, 404, {}, cors);
  });
  return backend;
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

test('the emailed code: checks the address, sends it, and says to look in the email', async ({
  page,
}) => {
  const backend = await mockBackend(page);
  await page.goto('/masuk');
  await page.getByLabel('Email').fill('bukan-email');
  await page.getByRole('button', { name: 'Kirim kode ke email' }).click();
  await expect(page.getByText('Isi alamat email yang benar ya')).toBeVisible();
  await page.getByLabel('Email').fill('geva@example.com');
  await page.getByRole('button', { name: 'Kirim kode ke email' }).click();
  await expect(page.getByRole('heading', { name: 'Cek emailmu!' })).toBeVisible();
  await expect(page.getByText('geva@example.com')).toBeVisible();
  expect(backend.codes).toEqual(['geva@example.com']);
});

test('asking for codes too often says to wait a moment', async ({ page }) => {
  const backend = await mockBackend(page);
  backend.tooMany = true;
  await page.goto('/masuk');
  await page.getByLabel('Email').fill('geva@example.com');
  await page.getByRole('button', { name: 'Kirim kode ke email' }).click();
  await expect(page.getByText('Terlalu sering meminta kode')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Cek emailmu!' })).toBeHidden();
});

test('the code from the email signs her in, and a wrong code is said kindly', async ({ page }) => {
  const backend = await mockBackend(page);
  await page.goto('/masuk');
  await page.getByLabel('Email').fill('tes@example.com');
  await page.getByRole('button', { name: 'Kirim kode ke email' }).click();
  await expect(page.getByRole('heading', { name: 'Cek emailmu!' })).toBeVisible();

  await page.getByLabel('Kode dari email').fill('999999');
  await page.getByRole('button', { name: 'Masuk dengan kode' }).click();
  await expect(page.getByRole('alert')).toContainText('Kodenya belum cocok');

  await page.getByLabel('Kode dari email').fill(CODE);
  await page.getByRole('button', { name: 'Masuk dengan kode' }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/mulai'); // a new account still has to onboard
  expect(backend.verifies.at(-1)).toEqual({ email: 'tes@example.com', otp: CODE });
});

test('signed in: the chip says synced, the Data API gets her token, and sign-out warns about changes that are still waiting', async ({
  page,
}) => {
  const backend = await mockBackend(page);
  backend.session = USER;
  await page.goto('/');
  await expect(page).toHaveURL((u) => u.pathname === '/mulai'); // a new account still has to onboard
  await finishOnboarding(page);
  await expect(chip(page, 'Tersinkron ✓')).toBeVisible();
  expect(backend.posts.some((p) => p.table === 'profiles' && p.rows[0]!.user_id === USER.id)).toBe(
    true,
  );
  // every request to the Data API carries Neon Auth's token for her, and nothing else identifies her
  expect(backend.tokens.length).toBeGreaterThan(0);
  for (const header of backend.tokens) {
    const payload = JSON.parse(
      Buffer.from(header!.replace('Bearer ', '').split('.')[1]!, 'base64url').toString(),
    );
    expect(payload).toMatchObject({ sub: USER.id, role: 'authenticated' });
  }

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
  expect(backend.signOuts).toBe(1);
});

test('signing out without a connection removes nothing and says so', async ({ page }) => {
  const backend = await mockBackend(page);
  backend.session = USER;
  await page.goto('/');
  await finishOnboarding(page);
  await page.getByRole('link', { name: 'Pengaturan' }).click();
  await expect.poll(() => outboxCount(page)).toBe(0);

  backend.offline = true;
  await page.getByRole('button', { name: 'Keluar', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Keluar', exact: true }).click();
  await expect(page.getByText('Belum bisa keluar')).toBeVisible();
  await expect(page).toHaveURL((u) => u.pathname === '/pengaturan');

  backend.offline = false; // back online: the same button now works
  await page.getByRole('dialog').getByRole('button', { name: 'Keluar', exact: true }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/masuk');
  expect(backend.signOuts).toBe(1);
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

  backend.session = USER; // from now on the service says she is signed in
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
  backend.session = USER;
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
  expect(backend.signOuts).toBe(1);
});

test('the sign-in page has no serious or critical accessibility problems', async ({ page }) => {
  await mockBackend(page);
  await page.goto('/masuk');
  await expect(page.getByRole('button', { name: 'Kirim kode ke email' })).toBeVisible();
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

test('the Google button hands over to Google through Neon Auth', async ({ page }) => {
  const backend = await mockBackend(page);
  await page.goto('/masuk');
  await page.getByRole('button', { name: 'Masuk dengan Google' }).click();
  await expect(page).toHaveURL(`${API}/google`); // the page left for the address Neon Auth gave
  expect(backend.social).toHaveLength(1);
  expect(backend.social[0]).toMatchObject({
    provider: 'google',
    callbackURL: 'http://localhost:5174/',
  });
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
  backend.session = USER;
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
  const backend = await mockBackend(page);
  backend.session = USER;
  await page.goto('/');
  await finishOnboarding(page);
  await page.goto('/nilai');
  await expect(page.getByRole('heading', { level: 1, name: 'Nilai' })).toBeVisible();

  // a slow connection: every answer from the server takes 4 seconds
  const slow = async (route: Route) => {
    await new Promise((resolve) => setTimeout(resolve, 4000));
    await route.fallback();
  };
  await page.route('**/neon-auth/**', slow);
  await page.route(`${API}/**`, slow);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Nilai' })).toBeVisible({
    timeout: 2500,
  });
  await expect(page).toHaveURL((u) => u.pathname === '/nilai');
});

test('the sign-in service cannot be reached because the connection is down: the app still opens with her data', async ({
  page,
}) => {
  const backend = await mockBackend(page);
  backend.session = USER;
  await page.goto('/');
  await finishOnboarding(page);
  await page.evaluate(async () => {
    const api = (window as unknown as { nilaiku: { createSemester(i: object): Promise<unknown> } })
      .nilaiku;
    await api.createSemester({ name: 'Semester Offline' });
  });

  // no internet: the sign-in cannot be checked, which is not the same as being signed out
  backend.offline = true;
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
  backend.session = USER;
  await page.goto('/');
  await finishOnboarding(page);
  return backend;
}

test('a login revoked elsewhere, with everything uploaded: this device is cleared like after a sign-out', async ({
  page,
}) => {
  const backend = await signedInAndOnboarded(page);
  await expect.poll(() => outboxCount(page)).toBe(0); // the profile is on the server

  backend.session = null;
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
  backend.session = null;
  await page.goto('/nilai');
  await expect(page).toHaveURL((u) => u.pathname === '/masuk');
  expect(await countRows(page, 'semesters')).toBe(1); // nothing was thrown away

  // someone signs in on this device: the leftover change is offered to them, not lost
  backend.failWrites = false;
  backend.session = OTHER;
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

test('a code that has expired brings her back to the sign-in page with a kind message', async ({
  page,
}) => {
  await mockBackend(page);
  await page.goto('/?error=token_expired');
  await expect(page).toHaveURL((u) => u.pathname === '/masuk' && u.search === '');
  await expect(page.getByRole('alert')).toContainText('Kodenya sudah kedaluwarsa');
  await expect(page.getByRole('button', { name: 'Kirim kode ke email' })).toBeVisible();
});

test('cancelling at Google says it was cancelled, and she can try again', async ({ page }) => {
  await mockBackend(page);
  await page.goto('/?error=access_denied&error_description=User+denied+access');
  await expect(page).toHaveURL((u) => u.pathname === '/masuk' && u.search === '');
  await expect(page.getByRole('alert')).toContainText('Masuk dibatalkan');
  await expect(page.getByRole('button', { name: 'Masuk dengan Google' })).toBeVisible();
});

test('coming back from Google signs her in, and her Google name is the nickname to start with', async ({
  page,
}) => {
  const backend = await mockBackend(page);
  backend.googleReturn = { ...USER, name: 'Geva Putri Anindita' };
  await page.goto('/?neon_auth_session_verifier=one-time-code');
  await expect(page).toHaveURL((u) => u.pathname === '/mulai');
  await expect(page.getByLabel('Namamu')).toHaveValue('Geva');
});

// ---- the app is brought back to the front ----

test('brought back to the front after the login ended elsewhere, the app signs this device out', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await signedInAndOnboarded(page);
  await expect.poll(() => outboxCount(page)).toBe(0);

  backend.session = null; // signed out on another device
  await page.clock.fastForward('20:00'); // Neon's client remembers the answer for about 15 minutes; this is later
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page).toHaveURL((u) => u.pathname === '/masuk');
});
