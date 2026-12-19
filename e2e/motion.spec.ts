import { expect, test, type Page } from '@playwright/test';
import { addTasks, seedProfile } from './helpers';

const finishATask = async (page: Page) => {
  await addTasks(page, [{ title: 'Selesaikan ini' }]);
  await page.goto('/tugas');
  await page.getByRole('tab', { name: 'Daftar' }).click();
  await page.getByLabel('Selesaikan Selesaikan ini').click();
};
const confettiCanvases = (page: Page) => page.locator('body > canvas').count();

test.beforeEach(async ({ page }) => {
  await seedProfile(page);
});

test('finishing a task pops confetti', async ({ page }) => {
  await finishATask(page);
  await expect.poll(() => confettiCanvases(page)).toBeGreaterThan(0);
});

test('with reduced motion on there is no confetti and nothing drifts or bobs', async ({ page }) => {
  await page.goto('/pengaturan');
  await page.getByLabel('Kurangi gerakan').selectOption('on');
  await expect(page.locator('html')).toHaveAttribute('data-reduce-motion', 'true');
  const animation = (selector: string) =>
    page.evaluate((s) => getComputedStyle(document.querySelector(s)!).animationName, selector);
  expect(await animation('.drift-a')).toBe('none');

  await finishATask(page);
  await page.waitForTimeout(600);
  expect(await confettiCanvases(page)).toBe(0);
  expect(
    await page.evaluate(
      () => getComputedStyle(document.querySelector('svg[aria-label="Selly"]')!).animationName,
    ),
  ).toBe('none');
});

test('the senja theme changes the page and is remembered', async ({ page }) => {
  await page.goto('/pengaturan');
  await page.getByLabel('Tema').selectOption('senja');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'senja');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'senja');
  await page.getByLabel('Tema').selectOption('pagi');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'senja');
});
