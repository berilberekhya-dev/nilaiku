import { expect, test } from '@playwright/test';
import { CODE, mockBackend, USER } from './fakeNeon';

// The production build WITH Neon settings, served with the headers vercel.json sends: signing in
// by emailed code, onboarding, syncing and signing out must all run without the browser blocking
// one thing. (csp-pwa.spec.ts does the same for the app without an account.)

test('signing in, syncing and signing out run under the security headers without one blocked request', async ({
  page,
}) => {
  const problems: string[] = [];
  await page.exposeFunction('reportBlocked', (what: string) => problems.push(what));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) =>
      (window as unknown as { reportBlocked: (s: string) => void }).reportBlocked(
        `${e.violatedDirective} blocked ${e.blockedURI || 'inline'}`,
      ),
    );
  });
  page.on('pageerror', (e) => problems.push(`error: ${e.message}`));
  const backend = await mockBackend(page);

  const response = await page.goto('/masuk');
  const csp = response!.headers()['content-security-policy'] ?? '';
  expect(csp).toContain('https://*.neon.tech');

  await page.getByLabel('Email').fill(USER.email);
  await page.getByRole('button', { name: 'Kirim kode ke email' }).click();
  await page.getByLabel('Kode dari email').fill(CODE);
  await page.getByRole('button', { name: 'Masuk dengan kode' }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/mulai');

  await page.getByLabel('Namamu').fill('Tes');
  await page.getByRole('button', { name: 'Lanjut' }).click();
  await page.getByRole('button', { name: 'Lewati' }).click();
  await page.getByRole('button', { name: 'Mulai kosong' }).click();
  await page.getByRole('button', { name: 'Ke Beranda' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Selamat');
  await expect(page.locator('text=Tersinkron ✓ >> visible=true')).toBeVisible();
  expect(backend.posts.some((p) => p.table === 'profiles' && p.rows[0]!.user_id === USER.id)).toBe(
    true,
  );

  await page.getByRole('link', { name: 'Pengaturan' }).click();
  await page.getByRole('button', { name: 'Keluar', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Keluar', exact: true }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/masuk');
  expect(backend.signOuts).toBe(1);

  expect(problems).toEqual([]);

  // and the policy really is enforced: a script injected into the page does not run
  const ran = await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.injected = true';
    document.head.append(script);
    return 'injected' in window;
  });
  expect(ran).toBe(false);
});
