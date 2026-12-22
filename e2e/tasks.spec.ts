import { expect, test, type Page } from '@playwright/test';
import {
  addLinkedTask,
  addTasks,
  dayFromNow,
  loadSample,
  openFirstCourse,
  seedProfile,
} from './helpers';

const goToList = async (page: Page) => {
  await page.goto('/tugas');
  await page.getByRole('tab', { name: 'Daftar' }).click();
};

test.beforeEach(async ({ page }) => {
  await seedProfile(page);
});

test('quick add: "Laporan praktikum besok !tinggi #lab" becomes the right task', async ({
  page,
}) => {
  await goToList(page);
  const bar = page.getByLabel('Tambah tugas');
  await bar.fill('Laporan praktikum besok !tinggi #lab');
  await expect(page.getByText('#lab')).toBeVisible(); // the preview shows what was understood
  await bar.press('Enter');
  await expect(bar).toHaveValue('');

  await page.getByRole('button', { name: 'Laporan praktikum' }).click();
  const panel = page.getByRole('dialog');
  await expect(panel.getByLabel('Tenggat')).toHaveValue(dayFromNow(1));
  await expect(panel.getByLabel('Prioritas')).toHaveValue('tinggi');
  await expect(panel.getByLabel('Tag (pisahkan dengan koma)')).toHaveValue('lab');
});

test('the task panel: steps drive the progress, notes have a preview, delete can be undone', async ({
  page,
}) => {
  await addTasks(page, [{ title: 'Skripsi bab 1' }]);
  await goToList(page);
  await page.getByRole('button', { name: 'Skripsi bab 1' }).click();
  const panel = page.getByRole('dialog');

  await panel.getByLabel('Tambah langkah').first().fill('Tulis pendahuluan');
  await panel.getByRole('button', { name: 'Tambah langkah' }).click();
  await panel.getByLabel('Tambah langkah').first().fill('Tulis metode');
  await panel.getByRole('button', { name: 'Tambah langkah' }).click();
  await panel.getByLabel('Centang Tulis pendahuluan').click();
  await expect(panel.getByRole('progressbar', { name: 'Progres' })).toHaveAttribute(
    'aria-valuenow',
    '50',
  );

  await panel.getByLabel('Catatan').fill('**penting** sekali');
  await panel.getByLabel('Catatan').blur();
  await panel.getByRole('button', { name: 'Pratinjau' }).click();
  await expect(panel.locator('strong')).toHaveText('penting');

  await panel.getByRole('button', { name: 'Hapus tugas' }).click();
  await expect(page.getByText('Tugas dihapus')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Skripsi bab 1' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Urungkan' }).click();
  await expect(page.getByRole('button', { name: 'Skripsi bab 1' })).toBeVisible();
});

test('finishing a task linked to a grade item asks for the score and saves it in the course', async ({
  page,
}) => {
  await loadSample(page);
  await addLinkedTask(page, 'Belajar UTS', 'UTS Tulis');
  await goToList(page);
  await page.getByLabel('Selesaikan Belajar UTS').click();
  const ask = page.getByRole('dialog', { name: 'Sudah dapat nilainya?' });
  await expect(ask.getByText('Masukkan nilai UTS Tulis')).toBeVisible();
  await ask.getByLabel('Nilai').fill('85');
  await ask.getByRole('button', { name: 'Simpan nilai' }).click();
  await expect(ask).toBeHidden(); // saved: leaving now would cut the write short

  await openFirstCourse(page);
  await expect(page.getByLabel('Nilai UTS Tulis')).toHaveValue('85');
  await expect(page.getByLabel('Selesaikan Belajar UTS')).toBeChecked(); // listed under the course too
});

test('tapping "Simpan nilai" right after typing still saves: an iPhone keeps the focus in the field', async ({
  page,
}) => {
  await loadSample(page);
  await addLinkedTask(page, 'Belajar UTS', 'UTS Tulis');
  await goToList(page);
  await page.getByLabel('Selesaikan Belajar UTS').click();
  const ask = page.getByRole('dialog', { name: 'Sudah dapat nilainya?' });
  await ask.getByLabel('Nilai').fill('85');
  await ask.getByRole('button', { name: 'Simpan nilai' }).dispatchEvent('click'); // no blur first
  await expect(ask).toBeHidden();
  await openFirstCourse(page);
  await expect(page.getByLabel('Nilai UTS Tulis')).toHaveValue('85');
});

test('a score prompt can be skipped', async ({ page }) => {
  await loadSample(page);
  await addLinkedTask(page, 'Belajar UTS', 'UTS Tulis');
  await goToList(page);
  await page.getByLabel('Selesaikan Belajar UTS').click();
  await page.getByRole('button', { name: 'Nanti saja' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('filters: terlambat and search narrow the list', async ({ page }) => {
  await addTasks(page, [
    { title: 'Sudah lewat', dueDate: dayFromNow(-3) },
    { title: 'Masih lama', dueDate: dayFromNow(10) },
  ]);
  await goToList(page);
  await page.getByRole('button', { name: 'Terlambat' }).click();
  await expect(page.getByRole('button', { name: 'Sudah lewat' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Masih lama' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Terlambat' }).click();
  await page.getByLabel('Cari tugas').fill('lama');
  await expect(page.getByRole('button', { name: 'Masih lama' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sudah lewat' })).toHaveCount(0);
});

test("Beranda shows today's tasks, what is coming up, and a gentle streak", async ({ page }) => {
  await addTasks(page, [
    { title: 'Kumpul laporan', dueDate: dayFromNow(0) },
    { title: 'Kuis minggu depan', dueDate: dayFromNow(3) },
  ]);
  await page.goto('/');
  const today = page.getByRole('region', { name: 'Tugas hari ini' });
  await expect(today.getByText('Kumpul laporan')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Yang akan datang' }).getByText('Kuis minggu depan'),
  ).toBeVisible();
  await expect(page.getByText('Mulai lagi hari ini, ya!')).toBeVisible();
  await today.getByLabel('Selesaikan Kumpul laporan').click(); // it leaves the list once done
  await expect(page.getByText('1 hari beruntun')).toBeVisible();
});

test('the + button opens quick add on any page (phone)', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the + button lives in the phone tab bar');
  await page.getByRole('button', { name: 'Tambah' }).click();
  await page.getByRole('dialog').getByLabel('Tambah tugas').fill('Beli buku besok');
  await page.getByRole('dialog').getByRole('button', { name: 'Tambah', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden(); // saved: leaving now would cut the write short
  await goToList(page);
  await expect(page.getByRole('button', { name: 'Beli buku' })).toBeVisible();
});

async function drag(
  page: Page,
  from: ReturnType<Page['locator']>,
  to: ReturnType<Page['locator']>,
  dy = 40,
) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + dy, { steps: 15 });
  await page.waitForTimeout(150); // the drop target is worked out on the next frame: letting go sooner drops on nothing
  await page.mouse.up();
}

test('board: a card dragged to Selesai stays there after a reload', async ({ page, isMobile }) => {
  test.skip(isMobile, 'dragging is checked with a mouse on the laptop size');
  await addTasks(page, [{ title: 'Tugas A' }, { title: 'Tugas B' }]);
  await page.goto('/tugas');
  await drag(
    page,
    page.getByRole('button', { name: 'Geser Tugas A' }),
    page.getByRole('region', { name: 'Selesai' }),
  );
  const done = page.getByRole('region', { name: 'Selesai' });
  await expect(done.getByText('Tugas A')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('region', { name: 'Selesai' }).getByText('Tugas A')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Belum' }).getByText('Tugas B')).toBeVisible();
});

test('calendar: dragging a task to another day changes its deadline', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'dragging is checked with a mouse on the laptop size');
  await addTasks(page, [{ title: 'Pindah hari', dueDate: dayFromNow(0) }]);
  await page.goto('/tugas');
  await page.getByRole('tab', { name: 'Kalender' }).click();
  await page.getByRole('button', { name: 'Minggu', exact: true }).click(); // today and its neighbour share one week
  const sunday = new Date().getDay() === 0;
  const target = dayFromNow(sunday ? -1 : 1);
  await drag(
    page,
    page.locator(`li[data-date="${dayFromNow(0)}"]`).getByRole('button', { name: 'Pindah hari' }),
    page.locator(`li[data-date="${target}"]`),
    30,
  );
  await expect(page.locator(`li[data-date="${target}"]`).getByText('Pindah hari')).toBeVisible();
});

test('calendar: the + on a day adds a task for that day', async ({ page }) => {
  await page.goto('/tugas');
  await page.getByRole('tab', { name: 'Kalender' }).click();
  await page
    .locator(`li[data-date="${dayFromNow(0)}"]`)
    .getByRole('button', { name: /Tambah tugas di/ })
    .click();
  await page.getByRole('dialog').getByLabel('Judul tugas').fill('Dari kalender');
  await page.getByRole('dialog').getByRole('button', { name: 'Tambah' }).click();
  await expect(
    page.locator(`li[data-date="${dayFromNow(0)}"]`).getByText('Dari kalender'),
  ).toBeVisible();
});
