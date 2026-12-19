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

/** Adds a course to the sample semester with the Standar template. */
export async function addCourse(page: Page, name: string) {
  await page.evaluate(async (n) => {
    const api = (window as unknown as Api).nilaiku;
    const semester = (await api.db.semesters.toArray())[0]!;
    await api.createCourse({
      semesterId: semester.id,
      name: n,
      sks: 3,
      color: 'sky',
      emoji: '🧬',
      template: 'standar',
    });
  }, name);
}

/** Opens the course page of the course with this name. */
export async function openCourse(page: Page, name: string) {
  const path = await page.evaluate(async (n) => {
    const course = (await (window as unknown as Api).nilaiku.db.courses.toArray()).find(
      (c) => c.name === n,
    )!;
    return `/nilai/${course.semesterId}/${course.id}`;
  }, name);
  await page.goto(path);
}

/** Creates tasks straight in the database (title plus optional fields). */
export async function addTasks(
  page: Page,
  tasks: { title: string; dueDate?: string; status?: 'todo' | 'doing' | 'done' }[],
) {
  await page.evaluate(async (list) => {
    const api = (window as unknown as Api).nilaiku;
    for (const t of list) await api.createTask(t);
  }, tasks);
}

/** A task linked to the sample course's ungraded item with this name. */
export async function addLinkedTask(page: Page, title: string, itemName: string) {
  await page.evaluate(
    async ({ title, itemName }) => {
      const api = (window as unknown as Api).nilaiku;
      const item = (await api.db.items.toArray()).find((i) => i.name === itemName)!;
      const component = (await api.db.components.get(item.componentId))!;
      await api.createTask({ title, courseId: component.courseId, itemId: item.id });
    },
    { title, itemName },
  );
}

/** Today plus `days`, as yyyy-MM-dd in the browser's local time. */
export const dayFromNow = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('sv-SE');
};
