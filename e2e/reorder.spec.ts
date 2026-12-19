import { expect, test } from '@playwright/test';
import { addCourse, loadSample, seedProfile } from './helpers';

test('dragging a course card reorders the courses and the order is kept', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'dragging is checked with a mouse on the laptop size');
  await seedProfile(page);
  await loadSample(page); // Kimia Dasar first
  await addCourse(page, 'Biologi Sel'); // second
  const path = await page.evaluate(async () => {
    const api = (window as unknown as { nilaiku: typeof import('../src/dev').nilaiku }).nilaiku;
    return `/nilai/${(await api.db.semesters.toArray())[0]!.id}`;
  });
  await page.goto(path);
  const cards = page.getByRole('link', { name: /Kimia Dasar|Biologi Sel/ });
  await expect(cards.first()).toContainText('Kimia Dasar');

  const from = (await page.getByRole('button', { name: 'Geser Biologi Sel' }).boundingBox())!;
  const to = (await cards.first().boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 40, to.y + 40, { steps: 15 });
  await page.mouse.up();
  await expect(cards.first()).toContainText('Biologi Sel');

  await page.reload();
  await expect(cards.first()).toContainText('Biologi Sel');
});
