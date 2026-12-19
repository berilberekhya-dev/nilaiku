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
