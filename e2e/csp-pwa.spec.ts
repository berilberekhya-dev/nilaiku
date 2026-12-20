import { expect, test } from '@playwright/test';

// The production build is served with the same security headers vercel.json sends. The whole app
// has to run under them, and the browser must not block a single thing.

test('the app runs under its security headers without one blocked request', async ({ page }) => {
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

  const response = await page.goto('/mulai');
  const headers = response!.headers();
  const csp = headers['content-security-policy'] ?? '';
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain('https://*.supabase.co');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');

  // the service worker is allowed to start too, which is what makes the offline use work
  await page.evaluate(() => navigator.serviceWorker.ready);

  // onboarding (the fonts, the confetti), then a dialog: its scroll lock adds a style rule of its own
  await page.getByLabel('Namamu').fill('Tes');
  await page.getByRole('button', { name: 'Lanjut' }).click();
  await page.getByRole('button', { name: 'Lewati' }).click();
  await page.getByRole('button', { name: 'Pakai contoh' }).click();
  await page.getByRole('button', { name: 'Ke Beranda' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tes');
  await page.getByRole('button', { name: 'Tambah' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  // the pages that load their own pieces of code
  await page.goto('/nilai');
  await page.getByRole('link', { name: /Contoh: Semester 1/ }).click();
  await page.getByRole('link', { name: /Kimia Dasar/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Kimia Dasar');
  await page.goto('/tugas');
  await expect(page.getByLabel('Tambah tugas')).toBeVisible();
  await page.goto('/santai');
  await page.getByRole('button', { name: /Cawan petri/ }).click();
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.getByRole('button', { name: 'Jatuhkan sel' }).click();

  // the backup download
  await page.goto('/pengaturan');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Ekspor data (JSON)' }).click();
  await download;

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
