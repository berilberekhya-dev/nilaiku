import { expect, test } from '@playwright/test';
import { loadSample, openFirstCourse, seedProfile, setScores } from './helpers';

// The plan's TC2: a weaker start (average 62,86), nothing from the exams yet.
const TC2 = {
  'Kuis 1': 60,
  'Kuis 2': 55,
  'Kuis 3': 65,
  'Kuis 4': 50,
  'Tugas Harian 1': 70,
  'Tugas Harian 2': 65,
  'Tugas Harian 3': 75,
  'Tugas Harian 4': 70,
};

test.beforeEach(async ({ page }) => {
  await seedProfile(page);
  await loadSample(page);
  await setScores(page, TC2);
  await openFirstCourse(page);
});

const summary = (page: import('@playwright/test').Page) =>
  page.getByRole('region', { name: 'Ringkasan & target' });

test('TC2: prediction, recommendation, challenge, and what each item needs', async ({ page }) => {
  const box = summary(page);
  await expect(box.getByRole('img', { name: /62,86.*BC/ })).toBeVisible();
  await expect(box.getByRole('group', { name: 'Rata-rata sejauh ini' })).toContainText('62,86');
  await expect(box.getByRole('group', { name: 'Poin aman' })).toContainText('22');
  await expect(box.getByRole('group', { name: 'Nilai maksimal' })).toContainText('87');
  await expect(box.getByText('Rekomendasi: B (realistis)')).toBeVisible();
  await expect(box.getByText(/Tantangan: AB \(try hard, butuh rata-rata 79/)).toBeVisible();

  // choosing A: every one of the 7 open items shows "Butuh 90" in Rata mode
  // what she taps is the bubble (the label); the radio itself is visually hidden
  await box
    .locator('label')
    .filter({ has: page.getByRole('radio', { name: /^A / }) })
    .click();
  await expect(box.getByRole('radio', { name: /^A / })).toBeChecked();
  await expect(page.getByText('Butuh 90', { exact: true })).toHaveCount(7);
  // the choice is remembered after a reload
  await page.reload();
  await expect(box.getByRole('radio', { name: /^A / })).toBeChecked();
  await expect(page.getByText('Butuh 90', { exact: true })).toHaveCount(7);
});

test('simulation: planned scores move the ring, reset puts it back', async ({ page }) => {
  const box = summary(page);
  await box.getByRole('button', { name: 'Simulasi' }).click();
  const slider = page.getByRole('slider', { name: 'Rencana nilai UTS Tulis' });
  await slider.focus();
  await slider.press('End');
  await expect(box.getByRole('img', { name: /62,86/ })).toHaveCount(0);
  await box.getByRole('button', { name: 'Reset simulasi' }).click();
  await expect(box.getByRole('img', { name: /62,86.*BC/ })).toBeVisible();
});

test('finishing a course locks it and it can be reopened', async ({ page }) => {
  const box = summary(page);
  await box.getByRole('button', { name: 'Selesai & kunci nilai' }).click();
  await page.getByLabel('Nilai resmi (opsional)').selectOption('AB');
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(box.getByText('Selesai', { exact: true })).toBeVisible();
  await box.getByRole('button', { name: 'Buka lagi' }).click();
  await expect(box.getByRole('button', { name: 'Selesai & kunci nilai' })).toBeVisible();
});
