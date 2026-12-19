import { expect, type Page } from '@playwright/test';
import type { Nilaiku } from '../src/dev';

type Api = { nilaiku: Nilaiku };

/** Opens the app and waits for the dev-only data handle (see src/dev.ts). */
async function openWithApi(page: Page, path: string) {
  await page.goto(path);
  await page.waitForFunction(() => 'nilaiku' in window);
}

/** Skips onboarding by writing the profile directly, then lands on Beranda. */
export async function seedProfile(page: Page, nickname = 'Tes') {
  await openWithApi(page, '/masuk');
  await page.evaluate(
    (n) =>
      (window as unknown as Api).nilaiku.completeOnboarding({ nickname: n, university: 'ITB' }),
    nickname,
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`${nickname}`);
}

/** Loads the "Contoh: Semester 1" data through the app's own seed function. */
export async function loadSample(page: Page) {
  await page.evaluate(() => (window as unknown as Api).nilaiku.loadSample());
}

/** How many changes are waiting in the sync outbox (raw IndexedDB, independent of the app code). */
export function outboxCount(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('nilaiku');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const req = db.transaction('outbox').objectStore('outbox').count();
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            db.close();
            resolve(req.result);
          };
        };
      }),
  );
}

/** Overwrites scores by item name, e.g. to turn the sample into the plan's TC2 numbers. */
export async function setScores(page: Page, scores: Record<string, number>) {
  await page.evaluate(async (entries) => {
    const api = (window as unknown as Api).nilaiku;
    const items = await api.db.items.toArray();
    for (const [name, value] of Object.entries(entries)) {
      await api.setScore(items.find((i) => i.name === name)!.id, value);
    }
  }, scores);
}

/** Opens the course page of the first course in the database. */
export async function openFirstCourse(page: Page) {
  const path = await page.evaluate(async () => {
    const course = (await (window as unknown as Api).nilaiku.db.courses.toArray())[0]!;
    return `/nilai/${course.semesterId}/${course.id}`;
  });
  await page.goto(path);
}
