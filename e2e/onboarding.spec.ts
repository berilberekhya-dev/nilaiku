import { expect, test } from '@playwright/test';
import { seedProfile } from './helpers';

test('first run: onboarding steps, the sample semester, and removing it with undo', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page).toHaveURL((u) => u.pathname === '/mulai');

  // step 1: the name is required
  await expect(page.getByRole('button', { name: 'Lanjut' })).toBeDisabled();
  await page.getByLabel('Namamu').fill('Tes');
  await page.getByRole('button', { name: 'Lanjut' }).click();

  // step 2: another university with its own name
  await page.getByText('Lainnya').click();
  await page.getByLabel('Nama kampusmu').fill('Universitas Contoh');
  await page.getByRole('button', { name: 'Lanjut' }).click();

  // step 3: try the sample
  await page.getByRole('button', { name: 'Pakai contoh' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Siap!');
  await page.getByRole('button', { name: 'Ke Beranda' }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Selamat');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tes!');

  // the sample semester has Kimia Dasar with the strong start filled in
  await page.goto('/nilai');
  await page.getByRole('link', { name: /Contoh: Semester 1/ }).click();
  await expect(page.getByText('Contoh', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: /Kimia Dasar/ }).click();
  await expect(page.getByLabel('Nilai Kuis 1')).toHaveValue('80');
  await expect(page.getByLabel('Nilai Tugas Harian 2')).toHaveValue('90');
  await page.goBack();

  // remove the sample with one button, then undo
  await page.getByRole('button', { name: 'Hapus contoh' }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/nilai');
  await expect(page.getByText('Contoh dihapus')).toBeVisible();
  await page.getByRole('button', { name: 'Urungkan' }).click();
  await expect(page.getByRole('link', { name: /Contoh: Semester 1/ })).toBeVisible();
});

test('skipping every optional step still finishes onboarding', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Namamu').fill('Dina');
  await page.getByRole('button', { name: 'Lanjut' }).click();
  await page.getByRole('button', { name: 'Lewati' }).click();
  await page.getByRole('button', { name: 'Mulai kosong' }).click();
  await page.getByRole('button', { name: 'Ke Beranda' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Dina!');
  await page.goto('/nilai');
  await expect(page.getByText('Belum ada semester. Yuk tambah yang pertama!')).toBeVisible();
});

test('someone who finished onboarding does not see it again', async ({ page }) => {
  await seedProfile(page);
  await page.goto('/mulai');
  await expect(page).toHaveURL((u) => u.pathname === '/');
});

test('finishing onboarding asks the browser to keep her data (Safari clears sites that sit unused)', async ({
  page,
}) => {
  await page.addInitScript(() => {
    (window as unknown as { persistAsked: number }).persistAsked = 0;
    // on the prototype: some browsers hand out a fresh navigator.storage object each time
    Object.defineProperty(Object.getPrototypeOf(navigator.storage), 'persist', {
      configurable: true,
      value: () => {
        (window as unknown as { persistAsked: number }).persistAsked++;
        return Promise.resolve(true);
      },
    });
  });
  await page.goto('/mulai');
  await page.getByLabel('Namamu').fill('Tes');
  await page.getByRole('button', { name: 'Lanjut' }).click();
  await page.getByRole('button', { name: 'Lewati' }).click();
  await page.getByRole('button', { name: 'Mulai kosong' }).click();
  await page.getByRole('button', { name: 'Ke Beranda' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Selamat');
  expect(
    await page.evaluate(() => (window as unknown as { persistAsked: number }).persistAsked),
  ).toBe(1);
});
