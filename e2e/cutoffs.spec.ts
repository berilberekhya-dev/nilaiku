import { expect, test } from '@playwright/test';
import { addCourse, loadSample, openCourse, seedProfile } from './helpers';

test.beforeEach(async ({ page }) => {
  await seedProfile(page);
  await loadSample(page);
  await addCourse(page, 'Biologi Sel');
});

const summary = (page: import('@playwright/test').Page) =>
  page.getByRole('region', { name: 'Ringkasan & target' });

test('changing the A cut-off of Kimia changes only Kimia', async ({ page }) => {
  await openCourse(page, 'Kimia Dasar');
  await expect(summary(page).getByRole('radio', { name: /^A 81\b/ })).toBeVisible();

  await page.getByRole('button', { name: 'Batas nilai' }).click();
  await expect(page.getByText('Cek silabus mata kuliahmu')).toBeVisible();
  await expect(page.getByLabel('Batas nilai A', { exact: true })).toHaveValue('80');
  await page.getByLabel('Batas nilai A', { exact: true }).fill('85');
  await page.getByLabel('Batas nilai A', { exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Simpan' }).click();
  // with the strong start (27,75 secured), A at 85 needs 88,08 on the rest: shown as 89
  await expect(summary(page).getByRole('radio', { name: /^A 89\b/ })).toBeVisible();

  await openCourse(page, 'Biologi Sel');
  await page.getByRole('button', { name: 'Batas nilai' }).click();
  await expect(page.getByLabel('Batas nilai A', { exact: true })).toHaveValue('80');
});

test('tapping Simpan right after typing still saves: an iPhone keeps the focus in the field', async ({
  page,
}) => {
  await openCourse(page, 'Kimia Dasar');
  await page.getByRole('button', { name: 'Batas nilai' }).click();
  await page.getByLabel('Batas nilai A', { exact: true }).fill('85');
  // no Enter, no tap elsewhere, and the click does not move focus (as on a phone)
  await page.getByRole('button', { name: 'Simpan' }).dispatchEvent('click');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(summary(page).getByRole('radio', { name: /^A 89\b/ })).toBeVisible();
});

test('the preview shows which letter a score gets, and bad cut-offs cannot be saved', async ({
  page,
}) => {
  await openCourse(page, 'Kimia Dasar');
  await page.getByRole('button', { name: 'Batas nilai' }).click();
  await page.getByLabel('Coba skor').fill('79,6');
  await page.getByLabel('Coba skor').press('Enter');
  await expect(page.getByText('79,6 → AB')).toBeVisible();

  // AB above A breaks the order: friendly message and Simpan is disabled
  await page.getByLabel('Batas nilai AB', { exact: true }).fill('90');
  await page.getByLabel('Batas nilai AB', { exact: true }).press('Enter');
  await expect(page.getByText('Batas nilai harus makin kecil ke bawah.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Simpan' })).toBeDisabled();
});

const applyAllWithA85 = async (page: import('@playwright/test').Page) => {
  await openCourse(page, 'Kimia Dasar');
  await page.getByRole('button', { name: 'Batas nilai' }).click();
  await page.getByLabel('Batas nilai A', { exact: true }).fill('85');
  await page.getByLabel('Batas nilai A', { exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Terapkan ke semua mata kuliah semester ini' }).click();
  await expect(
    page.getByText('Batas nilai dipakai di semua mata kuliah semester ini'),
  ).toBeVisible();
};

test('apply to the whole semester gives every course the new cut-offs', async ({ page }) => {
  await applyAllWithA85(page);
  await openCourse(page, 'Biologi Sel');
  await page.getByRole('button', { name: 'Batas nilai' }).click();
  await expect(page.getByLabel('Batas nilai A', { exact: true })).toHaveValue('85');
});

test('undo puts the old cut-offs back in every course', async ({ page }) => {
  await applyAllWithA85(page);
  await page.getByRole('button', { name: 'Urungkan' }).click();
  await openCourse(page, 'Biologi Sel');
  await page.getByRole('button', { name: 'Batas nilai' }).click();
  await expect(page.getByLabel('Batas nilai A', { exact: true })).toHaveValue('80');
});

test('settings: the default scale only changes new courses', async ({ page }) => {
  await page.goto('/pengaturan');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pengaturan');
  await expect(page.getByText('Ini hanya template untuk mata kuliah baru.')).toBeVisible();
  const defaults = page.getByRole('region', { name: 'Skala nilai default' });
  await defaults.getByLabel('Batas nilai A', { exact: true }).fill('82');
  await defaults.getByLabel('Batas nilai A', { exact: true }).press('Enter');
  await defaults.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByText('Tersimpan! ✨')).toBeVisible();

  await addCourse(page, 'Fisika');
  await openCourse(page, 'Fisika');
  await page.getByRole('button', { name: 'Batas nilai' }).click();
  await expect(page.getByLabel('Batas nilai A', { exact: true })).toHaveValue('82');
  await page.keyboard.press('Escape');

  await openCourse(page, 'Kimia Dasar');
  await page.getByRole('button', { name: 'Batas nilai' }).click();
  await expect(page.getByLabel('Batas nilai A', { exact: true })).toHaveValue('80');
});
