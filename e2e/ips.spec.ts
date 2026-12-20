import { expect, test } from '@playwright/test';
import { loadSample, seedProfile } from './helpers';

/** The plan's TC9/TC9b data: semester 1 (38 points, 12 SKS) and semester 2 (60 points, 18 SKS). */
async function seedTc9(page: import('@playwright/test').Page) {
  return page.evaluate(async () => {
    const api = (window as unknown as { nilaiku: typeof import('../src/dev').nilaiku }).nilaiku;
    const make = async (semesterId: string, name: string, sks: number, letter: string) => {
      const c = await api.createCourse({
        semesterId,
        name,
        sks,
        color: 'mint',
        emoji: '🧪',
        template: 'kosong',
      });
      await api.updateCourse(c.id, { finalLetterOverride: letter, status: 'selesai' });
      return c.id;
    };
    const s1 = await api.createSemester({ name: 'Semester 1' });
    const kalkulus1 = await make(s1.id, 'Kalkulus', 4, 'BC');
    await make(s1.id, 'Kimia Dasar', 3, 'A');
    await make(s1.id, 'Biologi Sel', 3, 'B');
    await make(s1.id, 'Bahasa Indonesia', 2, 'AB');
    const s2 = await api.createSemester({ name: 'Semester 2' });
    const kalkulus2 = await make(s2.id, 'Kalkulus Lanjut', 4, 'A');
    await make(s2.id, 'Fisika', 3, 'B');
    await make(s2.id, 'Biokimia', 3, 'B');
    await make(s2.id, 'Agama', 2, 'A');
    await make(s2.id, 'Olahraga', 2, 'AB');
    await make(s2.id, 'Inggris', 2, 'B');
    await make(s2.id, 'Seni', 2, 'BC');
    return { s1: s1.id, s2: s2.id, kalkulus1, kalkulus2 };
  });
}

test('TC9: IPS 3,17 for semester 1; TC9b/c: IPK 3,27, then 3,38 with the Kalkulus retake', async ({
  page,
}) => {
  await seedProfile(page);
  const ids = await seedTc9(page);

  await page.goto(`/nilai/${ids.s1}`);
  await expect(page.getByRole('group', { name: 'IPS aktual' })).toContainText('3,17');
  await expect(page.getByRole('group', { name: 'IPS proyeksi' })).toContainText('3,17');
  const table = page.getByRole('table');
  await expect(table.getByRole('row', { name: /Total/ })).toContainText('12');
  await expect(table.getByRole('row', { name: /Total/ })).toContainText('38');

  await page.goto('/nilai');
  await expect(page.getByRole('group', { name: 'IPK aktual' })).toContainText('3,27');
  await expect(page.getByRole('img', { name: /IPS per semester/ })).toBeVisible();

  await page.evaluate(
    ({ id, of }) =>
      (window as unknown as { nilaiku: typeof import('../src/dev').nilaiku }).nilaiku.updateCourse(
        id,
        { isRetakeOf: of },
      ),
    { id: ids.kalkulus2, of: ids.kalkulus1 },
  );
  await page.reload();
  await expect(page.getByRole('group', { name: 'IPK aktual' })).toContainText('3,38');
});

test('Beranda shows the IPS of the active semester, the IPK and the course strip', async ({
  page,
}) => {
  await seedProfile(page);
  await seedTc9(page);
  await page.goto('/');
  await expect(page.getByRole('group', { name: 'IPS proyeksi' })).toContainText('3,33');
  await expect(page.getByRole('group', { name: 'IPK proyeksi' })).toContainText('3,27');
  await expect(page.getByRole('link', { name: /Kalkulus Lanjut/ })).toBeVisible();
});

test('a target IPS on the semester page shows how close the projection is', async ({ page }) => {
  await seedProfile(page);
  const ids = await seedTc9(page);
  await page.goto(`/nilai/${ids.s1}`);
  await page.getByLabel('Target IPS').fill('3,5');
  await page.getByLabel('Target IPS').press('Enter');
  await expect(page.getByText('3,17 dari target 3,50')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Target IPS')).toHaveValue('3,5');
});

test('marking a course as a retake in its edit dialog replaces the old attempt in the IPK', async ({
  page,
}) => {
  await seedProfile(page);
  const ids = await seedTc9(page);
  await page.goto(`/nilai/${ids.s2}/${ids.kalkulus2}`);
  await page.getByRole('button', { name: 'Ubah', exact: true }).click();
  await page.getByLabel('Mengulang mata kuliah').selectOption({ label: 'Semester 1 · Kalkulus' });
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByRole('dialog')).toBeHidden(); // saved: leaving now would cut the write short
  await page.goto('/nilai');
  await expect(page.getByRole('group', { name: 'IPK aktual' })).toContainText('3,38');
});

test('the Target IPS helper lists the cheapest upgrade and can make it the course target', async ({
  page,
}) => {
  await seedProfile(page);
  await loadSample(page);
  await page.goto('/nilai');
  await page.getByRole('link', { name: /Contoh: Semester 1/ }).click();
  await page.getByLabel('Target IPS').fill('4');
  await page.getByLabel('Target IPS').press('Enter');

  const card = page.getByRole('region', { name: 'Jalan menuju IPS 4,00' });
  await expect(card.getByRole('link', { name: 'Kimia Dasar' })).toBeVisible();
  await expect(card.getByText('AB → A')).toBeVisible();
  await expect(card.getByText('rata-rata minimal 81 di sisa penilaian')).toBeVisible();
  await expect(card.getByText('Kalau semuanya berhasil, IPS-mu jadi 4,00.')).toBeVisible();

  await card.getByRole('button', { name: 'Jadikan target: Kimia Dasar A' }).click();
  await expect(
    card.getByRole('button', { name: 'Sudah jadi target: Kimia Dasar A' }),
  ).toBeDisabled();
  await card.getByRole('link', { name: 'Kimia Dasar' }).click();
  await expect(page.getByRole('radio', { name: /^A / })).toBeChecked();
});

test('the Target IPS helper says so when the projection already reaches the target', async ({
  page,
}) => {
  await seedProfile(page);
  await loadSample(page);
  await page.goto('/nilai');
  await page.getByRole('link', { name: /Contoh: Semester 1/ }).click();
  await page.getByLabel('Target IPS').fill('3,5');
  await page.getByLabel('Target IPS').press('Enter');
  await expect(page.getByText('IPS proyeksimu sudah 3,50. Target tercapai')).toBeVisible();
});

test('Beranda gives one line of advice: the closest exam and the score it needs', async ({
  page,
}) => {
  await seedProfile(page);
  await loadSample(page);
  // the UAS Tulis of the sample course is due in 3 days
  await page.evaluate(async () => {
    const api = (window as unknown as { nilaiku: typeof import('../src/dev').nilaiku }).nilaiku;
    const due = new Date();
    due.setDate(due.getDate() + 3);
    const iso = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;
    const uas = (await api.db.items.toArray()).find((i) => i.name === 'UAS Tulis')!;
    await api.updateItem(uas.id, { dueDate: iso });
  });
  await page.goto('/');
  const card = page.getByRole('region', { name: 'Insight hari ini' });
  await expect(card).toContainText(
    'UAS Tulis Kimia Dasar tinggal 3 hari lagi. Target 81 untuk dapat A.',
  );
});

test('without any due date Beranda still gives a hint from the suggestion engine', async ({
  page,
}) => {
  await seedProfile(page);
  await loadSample(page);
  await page.goto('/');
  const card = page.getByRole('region', { name: 'Insight hari ini' });
  await expect(card).toBeVisible();
  await expect(card).toContainText(/\S{5}/);
});
