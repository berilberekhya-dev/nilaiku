import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db/db';
import { setUserId } from '@/db/identity';
import { createSemester, setScore, addItems, createCourse } from '@/db/repo';
import { SyncEngine } from '../SyncEngine';
import { setSync, useSyncStore } from '../status';
import type { RealtimeClient } from '../types';
import { FakeServer } from './fakeServer';

class FakeRealtime implements RealtimeClient {
  channels: { handlers: { table: string; filter: string; cb: () => void }[] }[] = [];
  removed: unknown[] = [];
  channel() {
    const ch = {
      handlers: [] as { table: string; filter: string; cb: () => void }[],
      on(_t: 'postgres_changes', f: { table: string; filter: string }, cb: () => void) {
        ch.handlers.push({ table: f.table, filter: f.filter, cb });
        return ch;
      },
      subscribe: () => ch,
    };
    this.channels.push(ch);
    return ch;
  }
  removeChannel(ch: unknown) {
    this.removed.push(ch);
  }
  emit(table: string) {
    for (const ch of this.channels) for (const h of ch.handlers) if (h.table === table) h.cb();
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const FAST = { debounceMs: 10, realtimeDebounceMs: 5, intervalMs: 60_000 };

let server: FakeServer;
let engine: SyncEngine | null;
beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  server = new FakeServer();
  engine = null;
  setSync({ status: 'synced', lastSyncedAt: null, error: null });
  setUserId('u1'); // signed in: only this account's rows go up
});
afterEach(() => {
  engine?.stop();
  setUserId('guest');
});

const make = (
  opts: Partial<ConstructorParameters<typeof SyncEngine>[3]> = {},
  realtime: RealtimeClient | null = null,
) =>
  (engine = new SyncEngine(server.client(), realtime, 'u1', {
    ...FAST,
    isOnline: () => true,
    ...opts,
  }));

describe('SyncEngine.syncNow', () => {
  it('uploads what is queued, downloads what is new and says it is synced', async () => {
    await createSemester({ name: 'Dari HP' });
    server.seed('semesters', [
      {
        id: 'dari-laptop',
        user_id: 'u1',
        name: 'Dari laptop',
        order: 5,
        academic_year: null,
        term: null,
        target_ips: null,
        color: 'sky',
        deleted_at: null,
      },
    ]);
    await make().syncNow();
    expect(
      server
        .rows('semesters')
        .map((r) => r.name)
        .sort(),
    ).toEqual(['Dari HP', 'Dari laptop']);
    expect((await db.semesters.toArray()).map((r) => r.name).sort()).toEqual([
      'Dari HP',
      'Dari laptop',
    ]);
    expect(await db.outbox.count()).toBe(0);
    expect(useSyncStore.getState().status).toBe('synced');
    expect(useSyncStore.getState().lastSyncedAt).not.toBeNull();
  });

  it('reports offline for a dropped connection and keeps the queue', async () => {
    await createSemester({ name: 'S' });
    server.failWith = 'Failed to fetch';
    await make().syncNow();
    expect(useSyncStore.getState().status).toBe('offline');
    expect(await db.outbox.count()).toBe(1);
    server.failWith = null;
    await engine!.syncNow();
    expect(useSyncStore.getState().status).toBe('synced');
    expect(await db.outbox.count()).toBe(0);
  });

  it('reports an error with the reason for any other failure', async () => {
    await createSemester({ name: 'S' });
    server.failWith = 'permission denied for table semesters';
    await make().syncNow();
    expect(useSyncStore.getState()).toMatchObject({
      status: 'error',
      error: 'permission denied for table semesters',
    });
  });

  it('a row the database turns down shows as an error, while everything else still syncs both ways', async () => {
    const bad = await createSemester({ name: 'Ditolak' });
    const good = await createSemester({ name: 'Baik' });
    server.rejectIds.add(bad.id);
    server.seed('semesters', [
      {
        id: 'dari-laptop',
        user_id: 'u1',
        name: 'Dari laptop',
        order: 5,
        academic_year: null,
        term: null,
        target_ips: null,
        color: 'sky',
        deleted_at: null,
      },
    ]);
    await make().syncNow();

    expect(useSyncStore.getState().status).toBe('error');
    expect(useSyncStore.getState().error).toMatch(/1 .*row-level security/);
    expect(server.rows('semesters').map((r) => r.id)).toContain(good.id);
    expect((await db.semesters.get('dari-laptop'))?.name).toBe('Dari laptop'); // the download still ran
  });

  it('"try again" gives a turned-down row another go; the timer alone does not', async () => {
    const bad = await createSemester({ name: 'Ditolak' });
    server.rejectIds.add(bad.id);
    await make().syncNow();
    server.rejectIds.clear();

    await engine!.syncNow(); // the next timer round: still skipped, still said
    expect(useSyncStore.getState().status).toBe('error');
    expect(server.rows('semesters')).toEqual([]);

    await engine!.syncNow({ retry: true }); // she pressed the retry button
    expect(useSyncStore.getState().status).toBe('synced');
    expect(server.rows('semesters').map((r) => r.id)).toEqual([bad.id]);
  });

  it('sends nothing while the browser is offline', async () => {
    await createSemester({ name: 'S' });
    await make({ isOnline: () => false }).syncNow();
    expect(useSyncStore.getState().status).toBe('offline');
    expect(server.upserts).toEqual([]);
    expect(await db.outbox.count()).toBe(1);
  });

  it('a sync asked for during a sync runs again and picks up the newer edit', async () => {
    const semester = await createSemester({ name: 'S' });
    const course = await createCourse({
      semesterId: semester.id,
      name: 'K',
      sks: 2,
      color: 'sky',
      emoji: 'x',
      template: 'kosong',
    });
    const comp = await (
      await import('@/db/repo')
    ).createComponent(course.id, { name: 'Kuis', kind: 'kuis', weight: 100 });
    const [item] = await addItems(comp.id, 1);
    const e = make();
    server.onUpsert = async () => {
      server.onUpsert = null;
      await setScore(item!.id, 88);
      await e.syncNow(); // arrives while the first run is busy
    };
    await e.syncNow();
    expect(server.rows('items')[0]!.score).toBe(88);
    expect(await db.outbox.count()).toBe(0);
  });
});

describe('SyncEngine timing', () => {
  it('waits for a quiet moment after a write, then syncs once', async () => {
    const e = make();
    e.start();
    await sleep(40); // the first sync at start finishes
    server.upserts.length = 0;
    await createSemester({ name: 'A' });
    await createSemester({ name: 'B' });
    await sleep(80);
    expect(server.upserts.filter((u) => u.table === 'semesters')).toHaveLength(1);
    expect(server.rows('semesters')).toHaveLength(2);
  });

  it('syncs on start', async () => {
    await createSemester({ name: 'S' });
    make().start();
    await sleep(60);
    expect(server.rows('semesters')).toHaveLength(1);
  });

  it('stops syncing after stop()', async () => {
    const e = make();
    e.start();
    await sleep(30);
    e.stop();
    server.upserts.length = 0;
    await createSemester({ name: 'Setelah stop' });
    await sleep(60);
    expect(server.upserts).toEqual([]);
  });
});

describe('realtime', () => {
  it("listens to the student's own rows in every table and pulls early on a change", async () => {
    const rt = new FakeRealtime();
    make({}, rt).start();
    await sleep(40);
    const tables = rt.channels.flatMap((c) => c.handlers.map((h) => h.table)).sort();
    expect(tables).toEqual(['components', 'courses', 'items', 'profiles', 'semesters', 'tasks']);
    expect(rt.channels.every((c) => c.handlers.every((h) => h.filter === 'user_id=eq.u1'))).toBe(
      true,
    );

    server.seed('semesters', [
      {
        id: 'baru',
        user_id: 'u1',
        name: 'Dari laptop',
        order: 0,
        academic_year: null,
        term: null,
        target_ips: null,
        color: 'sky',
        deleted_at: null,
      },
    ]);
    rt.emit('semesters');
    await sleep(60);
    expect(await db.semesters.get('baru')).toBeDefined();
  });

  it('removes its channels when stopped', async () => {
    const rt = new FakeRealtime();
    const e = make({}, rt);
    e.start();
    await sleep(20);
    e.stop();
    expect(rt.removed.length).toBe(rt.channels.length);
  });
});
