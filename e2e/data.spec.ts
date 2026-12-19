import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Nilaiku } from '../src/dev';
import { loadSample, openFirstCourse, seedProfile } from './helpers';

type Api = { nilaiku: Nilaiku };

test.beforeEach(async ({ page }) => {
  await seedProfile(page);
});

/** Presses export and returns the downloaded file's text. */
async function exportFile(page: Page, saveAs: string) {
  await page.goto('/pengaturan');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Ekspor data (JSON)' }).click();
  await (await download).saveAs(saveAs);
  return readFileSync(saveAs, 'utf8');
}

test('export, wipe, import with "ganti semua": the same course comes back', async ({
  page,
}, testInfo) => {
  await loadSample(page);
  const text = await exportFile(page, testInfo.outputPath('cadangan.json'));
  const backup = JSON.parse(text);
  expect(backup.app).toBe('nilaiku');
  expect(backup.tables.courses.map((c: { name: string }) => c.name)).toEqual(['Kimia Dasar']);
  await expect(page.getByText('Cadangan tersimpan di perangkatmu')).toBeVisible();

  // a fresh start on this device: everything but the profile is gone
  await page.evaluate(async () => {
    const api = (window as unknown as Api).nilaiku;
    await Promise.all(api.db.tables.filter((t) => t.name !== 'profiles').map((t) => t.clear()));
  });
  await page.reload();

  await page.getByLabel('File cadangan').setInputFiles(testInfo.outputPath('cadangan.json'));
  const dialog = page.getByRole('dialog', { name: 'Impor dari cadangan?' });
  await expect(dialog.getByText('1 semester, 1 mata kuliah, 15 item nilai, 0 tugas')).toBeVisible();
  await dialog.getByRole('button', { name: 'Ganti semua' }).click();
  await expect(dialog.getByText('Yakin? Data di akun ini akan diganti')).toBeVisible();
  await dialog.getByRole('button', { name: 'Ya, ganti semua' }).click();
  await expect(page.getByText('Selesai! Datamu sudah masuk')).toBeVisible();

  await openFirstCourse(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kimia Dasar');
  await expect(page.getByRole('img', { name: /AB/ })).toBeVisible();
});

test('"gabungkan" keeps what is already here', async ({ page }, testInfo) => {
  await loadSample(page);
  await exportFile(page, testInfo.outputPath('cadangan.json'));
  await page.evaluate(async () => {
    const api = (window as unknown as Api).nilaiku;
    await api.db.semesters.clear();
    await api.createSemester({ name: 'Punyaku' });
  });
  await page.reload();

  await page.getByLabel('File cadangan').setInputFiles(testInfo.outputPath('cadangan.json'));
  await page.getByRole('dialog').getByRole('button', { name: 'Gabungkan' }).click();
  await expect(page.getByText('Selesai! Datamu sudah masuk')).toBeVisible();

  await page.goto('/nilai');
  await expect(page.getByRole('link', { name: /Punyaku/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Contoh: Semester 1/ })).toBeVisible();
});

test('a file that is not a Nilaiku backup says so and what to do next', async ({ page }) => {
  await page.goto('/pengaturan');
  const pick = (name: string, body: string) =>
    page
      .getByLabel('File cadangan')
      .setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(body) });

  await pick('catatan.json', 'halo, ini bukan json');
  await expect(page.getByRole('alert').getByText('File ini belum bisa dipakai')).toBeVisible();
  await expect(page.getByText('Isinya bukan file JSON')).toBeVisible();
  await expect(page.getByText('Pilih file .json yang kamu ekspor dari Nilaiku')).toBeVisible();

  await pick('lain.json', '{"hello":"world"}');
  await expect(page.getByText('Ini bukan file cadangan Nilaiku.')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the sample can be loaded and removed from the settings, with undo', async ({ page }) => {
  await page.goto('/pengaturan');
  await page.getByRole('button', { name: 'Muat contoh: Semester 1' }).click();
  await expect(page.getByRole('button', { name: 'Hapus contoh' })).toBeVisible();

  await page.getByRole('button', { name: 'Hapus contoh' }).click();
  await expect(page.getByRole('button', { name: 'Muat contoh: Semester 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Urungkan' }).click();
  await expect(page.getByRole('button', { name: 'Hapus contoh' })).toBeVisible();
});

test('Tentang shows the version, how to install, and the way to Privasi', async ({ page }) => {
  await page.goto('/pengaturan');
  const about = page.getByRole('region', { name: 'Tentang' });
  await expect(about.getByText(/^Nilaiku versi \d+\.\d+\.\d+/)).toBeVisible();
  await expect(about.getByText('Dibuat dengan sayang')).toBeVisible();
  await about.getByRole('link', { name: 'Baca Privasi' }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/privasi');
});
