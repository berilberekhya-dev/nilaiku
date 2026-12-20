import { beforeEach, describe, expect, it } from 'vitest';
import { PRESET_ITB } from '@/lib/grading';
import { FakeServer } from '@/sync/__tests__/fakeServer';
import { push } from '@/sync/push';
import { db } from '../db';
import { adoptGuestData, clearLocalData, hasGuestData, hasLeftoverData } from '../guest';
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

describe('data left on the device by a login that ended on its own', () => {
  const A = '11111111-1111-4111-8111-111111111111';
  const B = '22222222-2222-4222-8222-222222222222';

  /** Account A with changes that were never uploaded, then A's login ends and B signs in. */
  async function leftoverOfA() {
    setUserId(A);
    await completeOnboarding({ nickname: 'Punya A', university: 'ITB' });
    await createSemester({ name: 'Semester A' });
    setUserId(B);
  }

  it('is noticed for anyone who signs in, but not their own rows', async () => {
    await leftoverOfA();
    expect(await hasLeftoverData(B)).toBe(true);
    expect(await hasLeftoverData(A)).toBe(false);
    expect(await hasGuestData()).toBe(false); // it is not guest data, so the guest check stays as it was
  });

  it('is moved to the new account when she says yes, and queued for upload under it', async () => {
    await leftoverOfA();
    await db.outbox.clear();
    await adoptGuestData(B, { keepData: true });
    expect((await db.semesters.toArray()).map((s) => [s.name, s.userId])).toEqual([
      ['Semester A', B],
    ]);
    const queued = await db.outbox.toArray();
    expect(queued.some((o) => o.table === 'semesters')).toBe(true);
    expect(await db.profiles.get(A)).toBeUndefined();
    expect(await db.profiles.get(B)).toMatchObject({ nickname: 'Punya A', onboarded: true });
  });

  it('is thrown away when she says no', async () => {
    await leftoverOfA();
    await adoptGuestData(B, { keepData: false });
    expect(await db.semesters.count()).toBe(0);
    expect(await db.profiles.get(A)).toBeUndefined();
  });

  it('gets new ids when kept, because the server still holds the old ones under account A', async () => {
    const server = new FakeServer();
    server.rls = true;
    setUserId(A);
    const semester = await createSemester({ name: 'Semester A' });
    while ((await push(server.client(), A)) > 0); // A uploaded this much
    const course = await createCourse({
      semesterId: semester.id,
      name: 'Kimia',
      sks: 3,
      color: 'mint',
      emoji: '🧪',
      template: 'standar',
    }); // A's login ended before this went up
    setUserId(B);

    await adoptGuestData(B, { keepData: true });
    while ((await push(server.client(), B)) > 0);

    expect((await db.outbox.toArray()).filter((e) => e.rejected)).toEqual([]);
    const [kept] = await db.semesters.toArray();
    expect(kept).toMatchObject({ name: 'Semester A', userId: B });
    expect(kept!.id).not.toBe(semester.id);
    const [moved] = await db.courses.toArray();
    expect(moved).toMatchObject({ name: 'Kimia', userId: B, semesterId: kept!.id });
    expect(moved!.id).not.toBe(course.id);
    expect(server.rows('courses').map((r) => r.user_id)).toEqual([B]);
  });

  it('keeps the ids of what she entered as a guest, they were never on the server', async () => {
    const server = new FakeServer();
    server.rls = true;
    const semester = await createSemester({ name: 'Semester tamu' }); // guest
    await adoptGuestData(B, { keepData: true });
    while ((await push(server.client(), B)) > 0);
    expect((await db.semesters.toArray()).map((s) => s.id)).toEqual([semester.id]);
    expect(server.rows('semesters').map((r) => r.id)).toEqual([semester.id]);
  });
});
