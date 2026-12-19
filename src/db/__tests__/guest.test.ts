import { beforeEach, describe, expect, it } from 'vitest';
import { PRESET_ITB } from '@/lib/grading';
import { FakeServer } from '@/sync/__tests__/fakeServer';
import { push } from '@/sync/push';
import { db } from '../db';
import { adoptGuestData, clearLocalData, hasGuestData } from '../guest';
import { setUserId } from '../identity';
import { addItems, completeOnboarding, createCourse, createSemester, getProfile } from '../repo';

const REAL = '33333333-3333-4333-8333-333333333333';

beforeEach(async () => {
  setUserId('guest');
  await Promise.all(db.tables.map((t) => t.clear()));
});

async function guestWithData() {
  await completeOnboarding({ nickname: 'Tamu', university: 'ITB' });
  const semester = await createSemester({ name: 'Semester 1' });
  const course = await createCourse({
    semesterId: semester.id,
    name: 'Kimia',
    sks: 3,
    color: 'mint',
    emoji: '🧪',
    template: 'standar',
  });
  const [kuis] = await db.components.where('courseId').equals(course.id).sortBy('order');
  await addItems(kuis!.id, 2);
  await db.outbox.clear(); // a guest never uploads
}

describe('guest data', () => {
  it('is only data once a semester exists, the profile alone does not count', async () => {
    await completeOnboarding({ nickname: 'Tamu', university: 'ITB' });
    expect(await hasGuestData()).toBe(false);
    await createSemester({ name: 'S' });
    expect(await hasGuestData()).toBe(true);
  });

  it('moves to the account when she says yes, and uploads under the account id', async () => {
    await guestWithData();
    await adoptGuestData(REAL, { keepData: true });
    expect(await hasGuestData()).toBe(false);
    for (const table of ['semesters', 'courses', 'components', 'items'] as const) {
      expect(
        (await db.table(table).toArray()).every((r) => r.userId === REAL),
        table,
      ).toBe(true);
    }
    expect(await db.outbox.count()).toBeGreaterThan(8); // semester + course + 5 components + 2 items + profile

    const server = new FakeServer();
    while ((await push(server.client(), REAL)) > 0);
    expect(server.rows('items').every((r) => r.user_id === REAL)).toBe(true);
    expect(server.rows('profiles')[0]).toMatchObject({ id: REAL, user_id: REAL, nickname: 'Tamu' });
  });

  it('is thrown away when she says no, without uploading anything', async () => {
    await guestWithData();
    await adoptGuestData(REAL, { keepData: false });
    expect(await db.semesters.count()).toBe(0);
    expect(await db.courses.count()).toBe(0);
    expect(await db.items.count()).toBe(0);
    expect(
      await db.outbox.where('table').anyOf(['semesters', 'courses', 'components', 'items']).count(),
    ).toBe(0);
    expect(await db.profiles.get(REAL)).toBeDefined(); // the profile still carries over
  });

  it('keeps the account profile when it is already filled in', async () => {
    await completeOnboarding({ nickname: 'Tamu', university: 'ITB' });
    await db.profiles.put({
      ...(await getProfile())!,
      id: REAL,
      userId: REAL,
      nickname: 'Akun Lama',
      onboarded: true,
    });
    await adoptGuestData(REAL, { keepData: true });
    expect((await db.profiles.get(REAL))!.nickname).toBe('Akun Lama');
    expect(await db.profiles.get('guest')).toBeUndefined();
  });

  it('replaces a brand-new empty account profile with the one she filled in as a guest', async () => {
    await completeOnboarding({ nickname: 'Tamu', university: 'ITB' });
    await db.profiles.put({
      id: REAL,
      userId: REAL,
      updatedAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
      nickname: '',
      university: 'ITB',
      defaultScale: PRESET_ITB,
      defaultPace: 75,
      realisticMargin: 5,
      effortMargin: 15,
      mascotName: 'Selly',
      onboarded: false,
    });
    await adoptGuestData(REAL, { keepData: true });
    expect(await db.profiles.get(REAL)).toMatchObject({ nickname: 'Tamu', onboarded: true });
  });

  it('leaves rows that already belong to the account alone', async () => {
    await guestWithData();
    await db.semesters.put({
      id: 'mine',
      userId: REAL,
      updatedAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
      name: 'Punya akun',
      order: 9,
      color: 'sky',
    });
    await adoptGuestData(REAL, { keepData: false });
    expect((await db.semesters.toArray()).map((s) => s.name)).toEqual(['Punya akun']);
  });
});

describe('clearLocalData', () => {
  it('empties every table, the queue and the device notes', async () => {
    await guestWithData();
    await db.meta.put({ key: 'x', value: 1 });
    await createSemester({ name: 'Antri' });
    await clearLocalData();
    for (const t of db.tables) expect(await t.count(), t.name).toBe(0);
  });
});
