import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { assemble } from '@/db/assemble';
import { db } from '@/db/db';
import {
  addItems,
  createCourse,
  createSemester,
  deleteSemester,
  setScore,
  updateSemester,
} from '@/db/repo';
import { pull } from '../pull';
import { push, retryRejected } from '../push';
import { FakeServer } from './fakeServer';

let server: FakeServer;
beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  server = new FakeServer();
});

async function seedLocal() {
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
  const [item] = await addItems(kuis!.id, 1);
  return { semester, course, item: item! };
}

describe('push', () => {
  it('sends parents before children as snake_case rows, then empties the outbox', async () => {
    const { item } = await seedLocal();
    await push(server.client());
    expect(server.upserts.map((u) => u.table)).toEqual([
      'semesters',
      'courses',
      'components',
      'items',
    ]);
    expect(server.rows('items')[0]).toMatchObject({
      id: item.id,
      component_id: item.componentId,
      max_score: 100,
    });
    expect(await db.outbox.count()).toBe(0);
  });

  it('sends the latest state of a row once, however many times it was edited', async () => {
    const { item } = await seedLocal();
    await setScore(item.id, 50);
    await setScore(item.id, 60);
    await setScore(item.id, 70);
    await push(server.client());
    const sent = server.upserts.filter((u) => u.table === 'items');
    expect(sent).toHaveLength(1);
    expect(server.rows('items')[0]!.score).toBe(70);
  });

  it('keeps an edit made while the push is in flight for the next round', async () => {
    const { item } = await seedLocal();
    server.onUpsert = async () => {
      server.onUpsert = null;
      await setScore(item.id, 99);
    };
    await push(server.client());
    expect(await db.outbox.count()).toBe(1);
    await push(server.client());
    expect(server.rows('items')[0]!.score).toBe(99);
    expect(await db.outbox.count()).toBe(0);
  });

  it('keeps everything queued when the server cannot be reached', async () => {
    await seedLocal();
    const queued = await db.outbox.count();
    server.failWith = 'Failed to fetch';
    await expect(push(server.client())).rejects.toThrow('Failed to fetch');
    expect(await db.outbox.count()).toBe(queued);
  });

  it('never sends rows that belong to someone else, such as guest rows, and drops their queue entries', async () => {
    await seedLocal(); // written as the guest
    const sent = await push(server.client(), 'account-1');
    expect(sent).toBeGreaterThan(0);
    expect(server.upserts).toEqual([]);
    expect(await db.outbox.count()).toBe(0);
  });

  it('does nothing without queued changes', async () => {
    expect(await push(server.client())).toBe(0);
    expect(server.upserts).toEqual([]);
  });
});

describe('push when the database turns a row down', () => {
  async function twoSemesters() {
    const good = await createSemester({ name: 'Baik' });
    const bad = await createSemester({ name: 'Ditolak' });
    server.rejectIds.add(bad.id);
    return { good, bad };
  }

  it('sends everything else and keeps the turned-down row for later, without stopping', async () => {
    const { good, bad } = await twoSemesters();
    await expect(push(server.client())).resolves.toBeGreaterThan(0);

    expect(server.rows('semesters').map((r) => r.id)).toEqual([good.id]);
    const left = await db.outbox.toArray();
    expect(left.map((e) => e.rowId)).toEqual([bad.id]);
    expect(left[0]!.rejected).toMatch(/row-level security/);

    // later rounds skip it instead of failing again, and the queue behind it still moves
    const tries = server.upserts.length;
    const later = await createSemester({ name: 'Menyusul' });
    await expect(push(server.client())).resolves.toBe(1);
    expect(server.rows('semesters').map((r) => r.id)).toContain(later.id);
    expect(server.upserts.length).toBe(tries + 1);
  });

  it('still keeps everything when the problem is only the connection', async () => {
    await twoSemesters();
    server.rejectIds.clear();
    server.failWith = 'Failed to fetch';
    await expect(push(server.client())).rejects.toThrow('Failed to fetch');
    expect(await db.outbox.count()).toBe(2);
    expect((await db.outbox.toArray()).some((e) => e.rejected)).toBe(false);
  });

  it('tries the row again when she edits it, and the old stuck entry goes with it', async () => {
    const { bad } = await twoSemesters();
    await push(server.client());
    server.rejectIds.clear();
    await updateSemester(bad.id, { name: 'Ditolak, lalu diubah' });
    await push(server.client());
    expect(server.rows('semesters').find((r) => r.id === bad.id)!.name).toBe(
      'Ditolak, lalu diubah',
    );
    expect(await db.outbox.count()).toBe(0);
  });

  it('tries it again on request, once whatever was wrong is fixed', async () => {
    const { bad } = await twoSemesters();
    await push(server.client());
    server.rejectIds.clear();
    await push(server.client());
    expect(server.rows('semesters').some((r) => r.id === bad.id)).toBe(false); // still skipped

    await retryRejected();
    await push(server.client());
    expect(server.rows('semesters').some((r) => r.id === bad.id)).toBe(true);
    expect(await db.outbox.count()).toBe(0);
  });
});

describe('pull when the server holds a row this version cannot read', () => {
  async function serverWithNewerRow() {
    const { course } = await seedLocal();
    await push(server.client());
    const component = server.rows('components')[0]!;
    // a newer app on another device writes a component kind this version does not know
    server.seed('components', [{ ...component, kind: 'lab' }]);
    server.seed('tasks', [
      {
        id: 't1',
        user_id: 'guest',
        title: 'Tugas dari laptop',
        status: 'todo',
        priority: 'sedang',
        tags: [],
        notes: '',
        subtasks: [],
        progress_mode: 'auto',
        progress: 0,
        order: 0,
        deleted_at: null,
      },
    ]);
    await Promise.all(db.tables.map((t) => t.clear())); // a fresh device
    return { course, component };
  }

  it('skips that row and still downloads everything else', async () => {
    await serverWithNewerRow();
    await expect(pull(server.client())).resolves.toBeGreaterThan(0);
    expect(await db.semesters.count()).toBe(1);
    expect(await db.tasks.count()).toBe(1); // a later table was not held back
    expect(await db.components.count()).toBe(4); // the other four components came down
    expect((await db.meta.get('unreadableRows'))?.value).toBe(1);
  });

  it('tries the row again next time, so it arrives once the app can read it', async () => {
    const { component } = await serverWithNewerRow();
    await pull(server.client());
    server.seed('components', [{ ...component, kind: 'kuis' }]); // the app now knows the kind
    await pull(server.client());
    expect(await db.components.count()).toBe(5);
    expect((await db.meta.get('unreadableRows'))?.value).toBe(0);
  });
});

describe('pull', () => {
  it("brings another device's data over, without queueing it for upload", async () => {
    const { semester, item } = await seedLocal();
    await push(server.client());
    await Promise.all(db.tables.map((t) => t.clear())); // a fresh device

    const changed = await pull(server.client());
    expect(changed).toBeGreaterThan(0);
    expect(await db.outbox.count()).toBe(0);
    const trees = assemble({
      semesters: await db.semesters.toArray(),
      courses: await db.courses.toArray(),
      components: await db.components.toArray(),
      items: await db.items.toArray(),
    });
    expect(trees[0]!.id).toBe(semester.id);
    expect(trees[0]!.courses[0]!.components[0]!.items[0]!.id).toBe(item.id);
  });

  it('remembers where it stopped and only writes what changed', async () => {
    await seedLocal();
    await push(server.client());
    await pull(server.client());
    expect(await pull(server.client())).toBe(0); // nothing new: nothing rewritten
    const semester = (await db.semesters.toArray())[0]!;
    server.seed('semesters', [{ ...(server.rows('semesters')[0] as object), name: 'Dari laptop' }]);
    expect(await pull(server.client())).toBe(1);
    expect((await db.semesters.get(semester.id))!.name).toBe('Dari laptop');
  });

  it('never overwrites an edit that is still waiting to be uploaded', async () => {
    const { semester } = await seedLocal();
    await push(server.client());
    server.seed('semesters', [{ ...(server.rows('semesters')[0] as object), name: 'Dari laptop' }]);
    await updateSemester(semester.id, { name: 'Dari HP, belum terkirim' });
    await pull(server.client());
    expect((await db.semesters.get(semester.id))!.name).toBe('Dari HP, belum terkirim');
    await push(server.client());
    expect(server.rows('semesters')[0]!.name).toBe('Dari HP, belum terkirim'); // last write wins
  });

  it('keeps an edit she makes while the download is being written', async () => {
    const { semester } = await seedLocal();
    await push(server.client());
    server.seed('semesters', [{ ...(server.rows('semesters')[0] as object), name: 'Dari laptop' }]);

    // she types something in the moment between "is anything waiting?" and "write what came down":
    // the first time the download looks at the stored row, her edit starts
    let edit: Promise<void> | undefined;
    const typing = (row: unknown) => {
      edit ??= Dexie.ignoreTransaction(() => updateSemester(semester.id, { name: 'Dari HP' }));
      return row;
    };
    db.semesters.hook('reading', typing);
    try {
      await pull(server.client());
      await edit;
    } finally {
      db.semesters.hook('reading').unsubscribe(typing);
    }

    expect((await db.semesters.get(semester.id))!.name).toBe('Dari HP');
    const queued = await db.outbox.where('table').equals('semesters').toArray();
    expect(queued.some((e) => e.rowId === semester.id)).toBe(true);
    await push(server.client());
    expect(server.rows('semesters')[0]!.name).toBe('Dari HP'); // not the old value from the server
  });

  it('brings soft deletes over so the other device hides the rows too', async () => {
    const { semester } = await seedLocal();
    await push(server.client());
    await Promise.all(db.tables.map((t) => t.clear()));
    await pull(server.client());

    server.seed('semesters', [
      { ...(server.rows('semesters')[0] as object), deleted_at: '2026-02-01T00:00:00.000Z' },
    ]);
    await pull(server.client());
    expect((await db.semesters.get(semester.id))!.deletedAt).not.toBeNull();
  });

  it('a delete made here reaches the server as an update', async () => {
    const { semester } = await seedLocal();
    await push(server.client());
    await deleteSemester(semester.id);
    await push(server.client());
    expect(server.rows('semesters')[0]!.deleted_at).not.toBeNull();
  });

  it('reads every page, even when many rows share one timestamp', async () => {
    const rows = Array.from({ length: 5 }, (_, i) => ({
      id: `s${i}`,
      user_id: 'u1',
      name: `S${i}`,
      order: i,
      academic_year: null,
      term: null,
      target_ips: null,
      color: 'sky',
      deleted_at: null,
    }));
    server.seed('semesters', rows); // one timestamp for all five
    await pull(server.client(), { pageSize: 2 });
    expect(await db.semesters.count()).toBe(5);
  });

  it('writes nothing for a row that does not look right, and carries on with the others', async () => {
    server.seed('semesters', [{ id: 's1', name: 5 }]);
    await expect(pull(server.client())).resolves.toBe(0);
    expect(await db.semesters.count()).toBe(0);
    expect((await db.meta.get('unreadableRows'))?.value).toBe(1);
  });

  it('stops with an error when the server cannot be reached', async () => {
    server.failWith = 'Failed to fetch';
    await expect(pull(server.client())).rejects.toThrow('Failed to fetch');
  });
});
