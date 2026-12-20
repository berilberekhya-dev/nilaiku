import { expect, test, type Page } from '@playwright/test';
import { outboxCount, seedProfile } from './helpers';

/** The open accordion body of one component, found by the name of its header. */
const section = (page: Page, name: RegExp) => page.getByRole('region', { name });

test('M2 flow: semester, course, items, scores, reload, weight warning, undo', async ({ page }) => {
  await seedProfile(page);

  // Semester 1
  await page.goto('/nilai');
  await page.getByRole('button', { name: '+ Semester' }).click();
  await expect(page.getByLabel('Nama semester')).toHaveValue('Semester 1');
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Semester 1');

  // Kimia Dasar with the Standar template
  await page.getByRole('button', { name: '+ Mata kuliah' }).click();
  await page.getByLabel('Nama mata kuliah').fill('Kimia Dasar');
  await expect(page.getByLabel('Standar')).toBeChecked();
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kimia Dasar');
  for (const name of ['Kuis', 'Tugas Harian', 'UTS', 'UAS', 'Praktikum']) {
    await expect(
      page.getByRole('button', { name: `Pengaturan ${name}`, exact: true }),
    ).toBeVisible();
  }
  await expect(page.getByText('Total 100%')).toBeVisible();

  // Kuis 1-4 with "isi cepat"
  const kuis = section(page, /^Kuis/);
  await kuis.getByRole('button', { name: 'Isi cepat' }).click();
  await expect(page.getByLabel('Berapa item mau dibuat?')).toHaveValue('4');
  await page.getByRole('button', { name: 'Buat' }).click();
  for (const n of [1, 2, 3, 4]) await expect(page.getByLabel(`Nilai Kuis ${n}`)).toBeVisible();
  await expect(kuis.getByText('5% dari nilai akhir').first()).toBeVisible();

  // UTS Tulis / UTS Praktikum at 70/30
  await page.getByRole('button', { name: 'Pengaturan UTS', exact: true }).click();
  await page.getByText('Atur sendiri').click();
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  const uts = section(page, /^UTS/);
  await uts.getByRole('button', { name: '+ Item' }).click();
  await uts.getByRole('button', { name: '+ Item' }).click();
  for (const [from, to] of [
    ['UTS 1', 'UTS Tulis'],
    ['UTS 2', 'UTS Praktikum'],
  ]) {
    await page.getByRole('button', { name: `Ubah ${from}` }).click();
    await page.getByLabel('Nama item').fill(to);
    await page.getByRole('button', { name: 'Simpan' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    // the closing dialog hands focus back to its button a moment later: text typed before that is lost
    await expect(page.getByRole('button', { name: `Ubah ${to}` })).toBeFocused();
  }
  await page.getByLabel('Bobot UTS Tulis').fill('70');
  await page.getByLabel('Bobot UTS Tulis').press('Enter');
  await page.getByLabel('Bobot UTS Praktikum').fill('30');
  await page.getByLabel('Bobot UTS Praktikum').press('Enter');
  await expect(uts.getByText('17,5% dari nilai akhir', { exact: true })).toBeVisible();
  await expect(uts.getByText('7,5% dari nilai akhir', { exact: true })).toBeVisible();

  // a score with a decimal comma, and exactly one outbox entry for it
  const before = await outboxCount(page);
  await page.getByLabel('Nilai Kuis 1').fill('85,5');
  await page.getByLabel('Nilai Kuis 1').press('Enter');
  await expect(page.getByLabel('Nilai Kuis 1')).toHaveValue('85,5');
  await expect.poll(() => outboxCount(page)).toBe(before + 1);

  // a score above the maximum is refused and shows a friendly message
  await page.getByLabel('Nilai Kuis 2').fill('105');
  await page.getByLabel('Nilai Kuis 2').press('Enter');
  await expect(page.getByRole('alert')).toContainText('Isi angka antara 0 dan 100');
  await page.getByLabel('Nilai Kuis 2').press('Escape');
  await expect(page.getByLabel('Nilai Kuis 2')).toHaveValue('');

  // everything survives a reload
  await page.reload();
  await expect(page.getByLabel('Nilai Kuis 1')).toHaveValue('85,5');
  await expect(page.getByLabel('Bobot UTS Tulis')).toHaveValue('70');
  await expect(page.getByText('17,5% dari nilai akhir', { exact: true })).toBeVisible();

  // changing Praktikum from 15 to 5 makes the total 90 and shows the warning
  await page.getByRole('button', { name: 'Pengaturan Praktikum', exact: true }).click();
  await page.getByLabel('Bobot (%)').fill('5');
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByText('Total 90%')).toBeVisible();
  await expect(page.getByText('Total bobot belum 100%')).toBeVisible();

  // delete an item, then undo
  await page.getByRole('button', { name: 'Ubah Kuis 4' }).click();
  await page.getByRole('button', { name: 'Hapus item' }).click();
  await expect(page.getByLabel('Nilai Kuis 4')).toHaveCount(0);
  await expect(page.getByText('Item dihapus')).toBeVisible();
  await page.getByRole('button', { name: 'Urungkan' }).click();
  await expect(page.getByLabel('Nilai Kuis 4')).toBeVisible();
});

test('deleting a course can be undone', async ({ page }) => {
  await seedProfile(page);
  await page.goto('/nilai');
  await page.getByRole('button', { name: '+ Semester' }).click();
  await page.getByRole('button', { name: 'Simpan' }).click();
  await page.getByRole('button', { name: '+ Mata kuliah' }).click();
  await page.getByLabel('Nama mata kuliah').fill('Biologi Sel');
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Biologi Sel');

  await page.getByRole('button', { name: 'Hapus mata kuliah' }).click();
  await expect(page.getByText('Mata kuliah dihapus')).toBeVisible();
  await expect(page.getByText('Belum ada mata kuliah')).toHaveCount(2); // empty state title and body
  await page.getByRole('button', { name: 'Urungkan' }).click();
  await expect(page.getByRole('link', { name: /Biologi Sel/ })).toBeVisible();
});

test('a new course keeps running after the first score, even though other components have no items yet', async ({
  page,
}) => {
  await seedProfile(page);
  await page.goto('/nilai');
  await page.waitForFunction(() => 'nilaiku' in window);
  await page.evaluate(async () => {
    const api = (window as unknown as { nilaiku: typeof import('../src/dev').nilaiku }).nilaiku;
    const semester = await api.createSemester({ name: 'Semester 1' });
    const course = await api.createCourse({
      semesterId: semester.id,
      name: 'Biologi Sel',
      sks: 3,
      color: 'sky',
      emoji: '🧬',
      template: 'standar',
    });
    const kuis = (await api.db.components.where('courseId').equals(course.id).sortBy('order'))[0]!;
    const [first] = await api.addItems(kuis.id, 1);
    await api.setScore(first!.id, 85);
  });
  await page.goto('/nilai');
  await page
    .getByRole('link', { name: /Contoh|Semester 1/ })
    .first()
    .click();
  await page.getByRole('link', { name: /Biologi Sel/ }).click();

  const box = page.getByRole('region', { name: 'Ringkasan & target' });
  // one quiz of 85 at that pace is an A, and 80% of the grade is still open
  await expect(box.getByRole('img', { name: /85.*huruf A/ })).toBeVisible();
  await expect(box.getByRole('group', { name: 'Poin aman' })).toContainText('17');
  await expect(box.getByRole('group', { name: 'Nilai maksimal' })).toContainText('97');
  // not "complete": no "Selesai" chip and no final-grade sentence
  await expect(box.getByText('Selesai', { exact: true })).toHaveCount(0);
  await expect(box.getByText(/^Rekomendasi:/)).toBeVisible();
});

test('on Beranda the ring of a course with nothing entered stays empty', async ({ page }) => {
  await seedProfile(page);
  await page.goto('/nilai');
  await page.waitForFunction(() => 'nilaiku' in window);
  await page.evaluate(async () => {
    const api = (window as unknown as { nilaiku: typeof import('../src/dev').nilaiku }).nilaiku;
    const semester = await api.createSemester({ name: 'Semester 1' });
    await api.createCourse({
      semesterId: semester.id,
      name: 'Belum diisi',
      sks: 2,
      color: 'coral',
      emoji: '📚',
      template: 'standar',
    });
  });
  await page.goto('/');
  const ring = page
    .getByRole('link', { name: /Belum diisi/ })
    .locator('svg circle[stroke-dasharray]');
  await expect(ring.first()).toHaveCSS('opacity', '0');
});
