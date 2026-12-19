import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db/db';
import * as guest from '@/db/guest';
import { getUserId, readAccount, rememberAccount, setUserId } from '@/db/identity';
import { completeOnboarding, createSemester } from '@/db/repo';
import { loginLost, signOutHere } from '../session';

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

  it('does nothing when no account is remembered any more (another tab already dealt with it)', async () => {
    rememberAccount(null);
    await loginLost();
    expect(await db.semesters.count()).toBe(1);
    expect(getUserId()).toBe(ME.id);
  });
});

describe('a sign-out she asked for', () => {
  it('wipes the device even with changes waiting, and the "login ended" signal stays out of the way', async () => {
    await createSemester({ name: 'Belum terkirim' });
    let signalled: Promise<void> | undefined;
    await signOutHere(async () => {
      // supabase announces SIGNED_OUT while the sign-out is still going on
      signalled = loginLost();
      await signalled;
    });
    expect(await db.semesters.count()).toBe(0);
    expect(readAccount()).toBeNull();
    expect(getUserId()).toBe('guest');
  });
});
