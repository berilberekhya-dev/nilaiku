import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { Nilaiku } from '../src/dev';
import { loadSample, seedProfile } from './helpers';

type Api = { nilaiku: Nilaiku };

/**
 * Waits until nothing is fading or sliding any more (axe reads colors, and a half faded text
 * looks low in contrast): CSS animations are done, and Motion's inline opacity and transform stop changing.
 */
async function settle(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity,
      ),
  );
  const look = () =>
    page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          '#root [style*="opacity"], #root [style*="transform"]',
        ),
      ]
        .map((el) => `${getComputedStyle(el).opacity} ${getComputedStyle(el).transform}`)
        .join('|'),
    );
  // quiet for three looks in a row (a slow browser may not have started the fade at the first)
  let before = await look();
  let quiet = 0;
  for (let i = 0; i < 60 && quiet < 3; i++) {
    await page.waitForTimeout(150);
    const now = await look();
    quiet = now === before ? quiet + 1 : 0;
    before = now;
  }
}

/** Serious and critical problems on the page right now, as short readable lines. */
async function problems(page: Page): Promise<string[]> {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return result.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map(
      (v) =>
        `${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes
          .slice(0, 3)
          .map((n) => n.target.join(' '))
          .join(' | ')}`,
    );
}

const THEMES = ['pagi', 'senja'] as const;

for (const theme of THEMES) {
  test.describe(`axe, theme ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      // movement off, so nothing is caught half faded in; the theme is her device setting
      await page.addInitScript((theme) => {
        const raw = JSON.parse(localStorage.getItem('nilaiku-ui') ?? '{"state":{},"version":0}');
        raw.state.theme = theme;
        raw.state.reduceMotion = 'on';
        localStorage.setItem('nilaiku-ui', JSON.stringify(raw));
      }, theme);
      await seedProfile(page);
      await loadSample(page);
      await page.evaluate(async () => {
        const api = (window as unknown as Api).nilaiku;
        await api.createTask({
          title: 'Laporan praktikum',
          priority: 'tinggi',
          dueDate: '2099-01-01',
        });
      });
    });

    test('every page has no serious or critical accessibility problems', async ({ page }) => {
      const ids = await page.evaluate(async () => {
        const api = (window as unknown as Api).nilaiku;
        const course = (await api.db.courses.toArray())[0]!;
        return { s: course.semesterId, c: course.id };
      });
      const paths = [
        '/',
        '/nilai',
        `/nilai/${ids.s}`,
        `/nilai/${ids.s}/${ids.c}`,
        '/tugas',
        '/santai',
        '/pengaturan',
        '/privasi',
        '/halaman-yang-tidak-ada',
      ];
      const found: Record<string, string[]> = {};
      for (const path of paths) {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        await settle(page);
        const list = await problems(page);
        if (list.length) found[path] = list;
      }
      expect(found).toEqual({});
    });

    test('the task views and the open dialogs have none either', async ({ page }) => {
      const found: Record<string, string[]> = {};
      const check = async (where: string) => {
        await settle(page);
        const list = await problems(page);
        if (list.length) found[where] = list;
      };

      await page.goto('/tugas');
      for (const view of ['Papan', 'Daftar', 'Kalender']) {
        await page.getByRole('tab', { name: view }).click();
        await check(`tugas ${view}`);
      }

      await page.getByRole('tab', { name: 'Papan' }).click();
      await page
        .getByRole('button', { name: /Laporan praktikum/ })
        .last()
        .click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await check('task panel');
      await page.keyboard.press('Escape');

      const course = await page.evaluate(async () => {
        const api = (window as unknown as Api).nilaiku;
        const c = (await api.db.courses.toArray())[0]!;
        return `/nilai/${c.semesterId}/${c.id}`;
      });
      await page.goto(course);
      await page.getByRole('button', { name: 'Batas nilai' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await check('batas nilai');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Ubah', exact: true }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await check('ubah mata kuliah');
      await page.keyboard.press('Escape');

      await page.goto('/pengaturan');
      await page.getByLabel('File cadangan').setInputFiles({
        name: 'x.json',
        mimeType: 'application/json',
        buffer: Buffer.from('halo'),
      });
      await check('import error card');

      await page.goto('/santai');
      await page.getByRole('button', { name: /Bubble wrap/ }).click();
      await check('bubble wrap');
      expect(found).toEqual({});
    });
  });
}

test('the onboarding steps have no serious or critical problems', async ({ page }) => {
  await page.goto('/mulai');
  const found: Record<string, string[]> = {};
  const check = async (where: string) => {
    await settle(page);
    const list = await problems(page);
    if (list.length) found[where] = list;
  };
  // each step is looked at only once its own heading is on screen (the old one fades out first)
  const step = async (title: string) => {
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    // and fully faded in: the heading and everything around it is opaque
    await page.waitForFunction(() => {
      for (let el: Element | null = document.querySelector('h1'); el; el = el.parentElement) {
        if (getComputedStyle(el).opacity !== '1') return false;
      }
      return true;
    });
  };
  await step('Halo! Aku Selly. Siapa namamu?');
  await check('nama');
  await page.getByLabel('Namamu').fill('Tes');
  await page.getByRole('button', { name: 'Lanjut' }).click();
  await step('Kamu kuliah di mana?');
  await check('kampus');
  await page.getByRole('button', { name: 'Lewati' }).click();
  await step('Mau coba pakai contoh dulu?');
  await check('contoh');
  await page.getByRole('button', { name: 'Mulai kosong' }).click();
  await step('Siap!');
  await check('siap');
  expect(found).toEqual({});
});
