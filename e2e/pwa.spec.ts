import { expect, test } from '@playwright/test';

test('the manifest is complete and Chrome finds nothing in the way of installing', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'the installability check is a Chrome (CDP) feature');
  await page.goto('/mulai');
  const manifest = await (await page.request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({
    name: 'Nilaiku',
    short_name: 'Nilaiku',
    display: 'standalone',
    start_url: '/',
    lang: 'id',
  });
  const sizes = manifest.icons.map(
    (i: { sizes: string; purpose?: string }) => `${i.sizes} ${i.purpose ?? 'any'}`,
  );
  expect(sizes).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
  for (const icon of manifest.icons) {
    expect((await page.request.get(`/${icon.src}`)).status(), icon.src).toBe(200);
  }
  expect((await page.request.get('/apple-touch-icon.png')).status()).toBe(200);

  // the browser's own installability check, the same one that makes the install button show up
  await page.evaluate(() => navigator.serviceWorker.ready);
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  // "in-incognito" is only the test browser's private window, not something about the app
  expect(installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([]);
});

test('after one visit the app opens offline, with the data she entered', async ({
  page,
  context,
}) => {
  await page.goto('/mulai');
  // the service worker caches everything and says so for a few seconds: watch for it from the start
  const saysReady = expect(page.getByText('Siap dipakai tanpa internet')).toBeVisible({
    timeout: 30_000,
  });
  await page.getByLabel('Namamu').fill('Tes');
  await page.getByRole('button', { name: 'Lanjut' }).click();
  await page.getByRole('button', { name: 'Lewati' }).click();
  await page.getByRole('button', { name: 'Pakai contoh' }).click();
  await page.getByRole('button', { name: 'Ke Beranda' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tes');

  await saysReady;
  await page.evaluate(() => navigator.serviceWorker.ready); // installed means everything is cached

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tes');

  // other pages and the lazily loaded parts work too, straight from the cache
  await page.getByRole('link', { name: 'Nilai', exact: true }).first().click();
  await expect(page.getByRole('link', { name: /Contoh: Semester 1/ })).toBeVisible();
  await page.goto('/santai');
  await page.getByRole('button', { name: /Cawan petri/ }).click();
  await expect(page.locator('canvas').first()).toBeVisible();
});
