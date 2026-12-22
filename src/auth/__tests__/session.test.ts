import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db/db';
import * as guest from '@/db/guest';
import { getUserId, readAccount, rememberAccount, setUserId } from '@/db/identity';
import { completeOnboarding, createSemester } from '@/db/repo';
import { FakeServer } from '@/sync/__tests__/fakeServer';
import { push } from '@/sync/push';
import type { SyncEngine } from '@/sync/SyncEngine';
import { currentEngine, loginLost, setEngine, signOutHere } from '../session';

const ME = { id: '77777777-7777-4777-8777-777777777777', email: 'tes@example.com' };

// a tiny stand-in for the browser's localStorage (the unit tests run in node)
const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});

beforeEach(async () => {
  store.clear();
  vi.restoreAllMocks();
  await Promise.all(db.tables.map((t) => t.clear()));
  rememberAccount(ME);
  setUserId(ME.id);
  await completeOnboarding({ nickname: 'Tes', university: 'ITB' });
  await createSemester({ name: 'Semester 1' });
  await db.outbox.clear(); // everything is uploaded
});

describe('a login that ends on its own', () => {
  it('with everything uploaded, clears the device and only then forgets the account', async () => {
    // hold the clean-up half way: the account must still be remembered, so that a page closed
    // right now repeats the clean-up at the next start instead of leaving the data behind
    let release!: () => void;
    const real = guest.clearLocalData;
    vi.spyOn(guest, 'clearLocalData').mockImplementation(() =>
      new Promise<void>((resolve) => (release = resolve)).then(real),
    );

    const done = loginLost();
    await vi.waitFor(() => expect(guest.clearLocalData).toHaveBeenCalled());
    expect(readAccount()).toEqual(ME);
    expect(getUserId()).toBe(ME.id);

    release();
    await done;
    expect(readAccount()).toBeNull();
    expect(getUserId()).toBe('guest');
    expect(await db.semesters.count()).toBe(0);
    expect(await db.profiles.count()).toBe(0);
  });

  it('with changes still waiting, keeps everything on the device and forgets the account', async () => {
    await createSemester({ name: 'Belum terkirim' }); // queues an upload
    await loginLost();
    expect(await db.semesters.count()).toBe(2);
    expect(readAccount()).toBeNull();
    expect(getUserId()).toBe('guest');
  });

  it('leaves the data alone when no account is remembered any more (another tab already dealt with it), but this tab stops acting as that account', async () => {
    rememberAccount(null);
    await loginLost();
    expect(await db.semesters.count()).toBe(1);
    expect(getUserId()).toBe('guest');
  });

  it('never wipes data that was entered without an account, even when the queue looks empty', async () => {
    // she entered a semester as a guest, signed in and pressed "Nanti" on the question about it;
    // the first upload skips rows that are not hers and clears their queue entries
    setUserId('guest');
    await createSemester({ name: 'Semester tamu' });
    setUserId(ME.id);
    const server = new FakeServer();
    while ((await push(server.client(), ME.id)) > 0);
    expect(await db.outbox.count()).toBe(0);

    await loginLost(); // days later the session is revoked elsewhere
    expect((await db.semesters.toArray()).map((s) => s.name)).toContain('Semester tamu');
    expect(readAccount()).toBeNull();
  });
});

describe('a sign-out she asked for', () => {
  it('wipes the device even with changes waiting, and the "login ended" signal stays out of the way', async () => {
    await createSemester({ name: 'Belum terkirim' });
    let signalled: Promise<void> | undefined;
    await signOutHere(async () => {
      // another tab or the auth library may announce the end while the sign-out is still going on
      signalled = loginLost();
      await signalled;
    });
    expect(await db.semesters.count()).toBe(0);
    expect(readAccount()).toBeNull();
    expect(getUserId()).toBe('guest');
  });

  it('removes nothing when the server cannot be reached, and keeps syncing', async () => {
    const engine = { stop: vi.fn(), start: vi.fn() };
    setEngine(engine as unknown as SyncEngine);
    await createSemester({ name: 'Belum terkirim' });
    await expect(
      signOutHere(async () => {
        throw new TypeError('Failed to fetch');
      }),
    ).rejects.toThrow('Failed to fetch');
    expect(await db.semesters.count()).toBe(2);
    expect(readAccount()).toEqual(ME);
    expect(getUserId()).toBe(ME.id);
    expect(engine.stop).toHaveBeenCalledOnce();
    expect(engine.start).toHaveBeenCalledOnce();
    expect(currentEngine()).toBe(engine);
    setEngine(null);
  });
});
