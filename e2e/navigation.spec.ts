import { expect, test } from '@playwright/test';
import { seedProfile } from './helpers';

const destinations = [
  { label: 'Nilai', path: '/nilai', heading: 'Nilai' },
  { label: 'Tugas', path: '/tugas', heading: 'Tugas' },
  { label: 'Santai', path: '/santai', heading: 'Ruang Santai' },
  { label: 'Beranda', path: '/', heading: /^Selamat/ },
];

test('the main menu opens every page', async ({ page, isMobile }) => {
  await seedProfile(page);
  const nav = page.getByRole('navigation', { name: isMobile ? 'Menu bawah' : 'Menu utama' });
  await expect(nav).toBeVisible();
  for (const d of destinations) {
    await nav.getByRole('link', { name: d.label, exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === d.path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(d.heading);
  }
});

test('settings is reachable on both screen sizes', async ({ page }) => {
  await seedProfile(page);
  await page.getByRole('link', { name: 'Pengaturan' }).click();
  await expect(page).toHaveURL((url) => url.pathname === '/pengaturan');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pengaturan');
});

test('desktop sidebar is 240px wide and can collapse', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the sidebar only exists on desktop');
  await seedProfile(page);
  const nav = page.getByRole('navigation', { name: 'Menu utama' });
  const width = async () => (await nav.boundingBox())!.width;
  expect(await width()).toBe(240);
  await page.getByRole('button', { name: 'Ciutkan menu' }).click();
  await expect.poll(width).toBeLessThan(100);
  await page.getByRole('button', { name: 'Lebarkan menu' }).click();
  await expect.poll(width).toBe(240);
});

test('mobile has the center add button and never scrolls sideways', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the bottom tabs only exist on mobile');
  await seedProfile(page);
  await expect(page.getByRole('button', { name: 'Tambah' })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('sign-in and onboarding are full screen without the menu', async ({ page }) => {
  for (const path of ['/masuk', '/mulai']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('navigation')).toHaveCount(0);
  }
});

test('an unknown address shows a friendly page with a way home', async ({ page }) => {
  await seedProfile(page);
  await page.goto('/ngawur');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('tidak ketemu');
  await page.getByRole('link', { name: 'Ke Beranda' }).click();
  await expect(page).toHaveURL((url) => url.pathname === '/');
});

test('a page that cannot load shows a soft error card and the menu still works', async ({
  page,
}) => {
  await seedProfile(page);
  await page.route('**/features/settings/SettingsPage.tsx*', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('link', { name: 'Pengaturan' }).first().click();
  const card = page.getByRole('alert');
  await expect(card.getByText('Halaman ini belum bisa dibuka')).toBeVisible();
  await expect(card.getByRole('button', { name: 'Muat ulang' })).toBeVisible();
  // the rest of the app is untouched
  await page.getByRole('link', { name: 'Beranda' }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tes');
});
