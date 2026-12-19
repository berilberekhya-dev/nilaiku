import { expect, test } from '@playwright/test';
import { loadSample, openFirstCourse, seedProfile } from './helpers';

test.beforeEach(async ({ page }) => {
  await seedProfile(page);
});

const openToy = async (page: import('@playwright/test').Page, name: string) => {
  await page.goto('/santai');
  await page.getByRole('button', { name: `Buka ${name}` }).click();
};

test('bubble wrap counts the pops, refills, and the room remembers the total', async ({ page }) => {
  await openToy(page, 'Bubble wrap');
  const fresh = page.locator('button:not([disabled])[aria-label="Letuskan gelembung"]');
  for (let i = 0; i < 3; i++) await fresh.first().click();
  await expect(page.getByText('3 diletuskan di sini')).toBeVisible();
  await page.getByRole('button', { name: 'Isi ulang' }).click();
  await expect(page.getByText('0 diletuskan di sini')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('3 gelembung diletuskan')).toBeVisible();
});

test('the petri dish only loads its physics library when it is opened', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (r) => requested.push(r.url()));
  await page.goto('/santai');
  expect(requested.some((u) => /matter/i.test(u))).toBe(false);
  await page.getByRole('button', { name: 'Buka Cawan petri' }).click();
  await expect.poll(() => requested.some((u) => /matter/i.test(u))).toBe(true);
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.getByRole('button', { name: 'Jatuhkan sel' }).click();
  await page.getByRole('button', { name: 'Goyang' }).click();
});

test('breathing together shows the prompts', async ({ page }) => {
  await openToy(page, 'Napas bareng');
  await page.getByRole('button', { name: 'Mulai' }).click();
  await expect(page.getByText('Tarik napas...')).toBeVisible();
  await page.getByRole('button', { name: 'Berhenti' }).click();
});

test('the DNA doodle takes a drag without trouble', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openToy(page, 'DNA doodle');
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 40, box.y + box.height - 60, { steps: 25 });
  await page.mouse.up();
  expect(errors).toEqual([]);
});

test('the message card flips over to a kind line', async ({ page }) => {
  await openToy(page, 'Pesan semangat');
  const card = page.getByRole('button', { name: 'Ketuk untuk buka pesan' });
  await card.click();
  await expect(page.getByRole('button', { name: 'Ketuk untuk buka pesan' })).toHaveCount(0);
});

test('the sparkle button gives a message from any page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Pesan semangat' }).click();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Ketuk untuk buka pesan' }),
  ).toBeVisible();
});

test('Selly says something nice when she is tapped', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Selly', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: /\S{3}/ })).toBeVisible();
});

test('a low score gets a hug and a gentle offer, a good one does not', async ({ page }) => {
  await loadSample(page);
  await openFirstCourse(page);
  await page.getByLabel('Nilai Laporan 2').fill('85');
  await page.getByLabel('Nilai Laporan 2').press('Enter');
  await expect(page.getByText('Mau main sebentar dulu?')).toHaveCount(0);

  await page.getByLabel('Nilai Laporan 1').fill('30');
  await page.getByLabel('Nilai Laporan 1').press('Enter');
  await expect(page.getByText('Gapapa, kita kejar bareng! Mau main sebentar dulu?')).toBeVisible();
  await page.getByRole('button', { name: 'Ke Ruang Santai' }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/santai');
});

test('the grade page has a calm minute of breathing', async ({ page }) => {
  await loadSample(page);
  await openFirstCourse(page);
  await page.getByRole('button', { name: 'Napas bareng' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Mulai' }).click();
  await expect(page.getByText('Tarik napas...')).toBeVisible();
});
