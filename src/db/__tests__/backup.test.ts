import { beforeEach, describe, expect, it } from 'vitest';
import { BACKUP_VERSION, exportBackup, importBackup, parseBackup, summarize } from '../backup';
import { db } from '../db';
import { setUserId } from '../identity';
import {
  addItems,
  completeOnboarding,
  createCourse,
  createSemester,
  createTask,
  deleteCourse,
  saveProfile,
  setScore,
  updateSemester,
} from '../repo';
import type { Backup } from '../backup';

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

async function wipe(user: string) {
  setUserId(user);
  await Promise.all(db.tables.map((t) => t.clear()));
}

/** A small but complete account: profile, semester, course with its components, graded items, a linked task. */
async function accountWithData() {
  await completeOnboarding({ nickname: 'Geva', university: 'ITB' });
  await saveProfile({ mascotName: 'Cellie', realisticMargin: 7 });
  const semester = await createSemester({ name: 'Semester 1' });
  await updateSemester(semester.id, { targetIps: 3.5 });
  const course = await createCourse({
    semesterId: semester.id,
    name: 'Kimia Dasar',
    sks: 3,
    color: 'mint',
    emoji: '🧪',
    template: 'standar',
  });
  const [kuis] = await db.components.where('courseId').equals(course.id).sortBy('order');
  const items = await addItems(kuis!.id, 2);
  await setScore(items[0]!.id, 80);
  const task = await createTask({ title: 'Laporan', courseId: course.id, itemId: items[1]!.id });
  return { semester, course, items, task };
}

/** Everything live, described by names instead of ids, so a copy with other ids compares equal. */
async function shape() {
  const [semesters, courses, components, items, tasks] = await Promise.all([
    live('semesters'),
    live('courses'),
    live('components'),
    live('items'),
    live('tasks'),
  ]);
  const nameOf = (rows: { id: string; name?: string; title?: string }[], id?: string) =>
    id === undefined ? null : (rows.find((r) => r.id === id)?.name ?? null);
  const sorted = <T>(rows: T[]) =>
    rows.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return {
    semesters: sorted(
      semesters.map((r) => ({ name: r.name, targetIps: r.targetIps, order: r.order })),
    ),
    courses: sorted(
      courses.map((r) => ({
        name: r.name,
        sks: r.sks,
        status: r.status,
        scale: r.scale,
        semester: nameOf(semesters, r.semesterId),
      })),
    ),
    components: sorted(
      components.map((r) => ({
        name: r.name,
        weight: r.weight,
        kind: r.kind,
        course: nameOf(courses, r.courseId),
      })),
    ),
    items: sorted(
      items.map((r) => ({
        name: r.name,
        score: r.score,
        max: r.maxScore,
        component: nameOf(components, r.componentId),
      })),
    ),
    tasks: sorted(
      tasks.map((r) => ({
        title: r.title,
        course: nameOf(courses, r.courseId),
        item: nameOf(items, r.itemId),
      })),
    ),
  };
}

const live = async (table: 'semesters' | 'courses' | 'components' | 'items' | 'tasks') =>
  (await db.table(table).toArray()).filter((r) => r.deletedAt === null);

beforeEach(() => wipe(A));

describe('exportBackup', () => {
  it('has a version, the date, the profile and the live rows of every table', async () => {
    const { course } = await accountWithData();
    await deleteCourse(course.id);
    const kept = await createSemester({ name: 'Semester 2' });

    const backup = await exportBackup();
    expect(backup.app).toBe('nilaiku');
    expect(backup.schemaVersion).toBe(BACKUP_VERSION);
    expect(Date.parse(backup.exportedAt)).not.toBeNaN();
    expect(backup.tables.profile?.mascotName).toBe('Cellie');
    expect(backup.tables.semesters.map((s) => s.id)).toContain(kept.id);
    // the deleted course and everything under it stay out of the file
    expect(backup.tables.courses).toEqual([]);
    expect(backup.tables.components).toEqual([]);
    expect(backup.tables.items).toEqual([]);
  });

  it('survives a trip through JSON text', async () => {
    await accountWithData();
    const backup = await exportBackup();
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(summarize(parsed.backup)).toEqual(summarize(backup));
  });
});

describe('importing into a fresh account (replace)', () => {
  it('restores identical data and makes it the new account’s own', async () => {
    await accountWithData();
    const text = JSON.stringify(await exportBackup());
    const before = await shape();

    await wipe(B);
    await completeOnboarding({ nickname: 'Geva baru', university: 'ITB' });
    const parsed = parseBackup(text);
    if (!parsed.ok) throw new Error(parsed.reason);
    await importBackup(parsed.backup, 'replace');

    expect(await shape()).toEqual(before);
    for (const table of ['semesters', 'courses', 'components', 'items', 'tasks'] as const) {
      expect(
        (await live(table)).every((r) => r.userId === B),
        `${table} owned by the new account`,
      ).toBe(true);
    }
    // settings came along too, under the new account's own profile id
    const profile = await db.profiles.get(B);
    expect(profile?.mascotName).toBe('Cellie');
    expect(profile?.realisticMargin).toBe(7);
    expect(profile?.nickname).toBe('Geva');
    expect(await db.profiles.get(A)).toBeUndefined();
  });

  it('gives rows from another account new ids, so they cannot clash with the old rows still on the server', async () => {
    const { semester, course, items, task } = await accountWithData();
    const old = new Set([semester.id, course.id, task.id, ...items.map((i) => i.id)]);
    for (const table of ['components'] as const) for (const r of await live(table)) old.add(r.id);
    const parsed = parseBackup(JSON.stringify(await exportBackup()));
    if (!parsed.ok) throw new Error(parsed.reason);

    await wipe(B);
    await completeOnboarding({ nickname: 'x', university: 'ITB' });
    await importBackup(parsed.backup, 'replace');

    for (const table of ['semesters', 'courses', 'components', 'items', 'tasks'] as const) {
      const rows = await live(table);
      expect(rows.length, table).toBeGreaterThan(0);
      expect(
        rows.some((r) => old.has(r.id)),
        `${table} reuses an id of the other account`,
      ).toBe(false);
    }
  });

  it('is the same on a second import of the same file: nothing is added twice', async () => {
    await accountWithData();
    const parsed = parseBackup(JSON.stringify(await exportBackup()));
    if (!parsed.ok) throw new Error(parsed.reason);
    await wipe(B);
    await completeOnboarding({ nickname: 'x', university: 'ITB' });

    await importBackup(parsed.backup, 'merge');
    const once = await shape();
    const queued = await db.outbox.count();
    await importBackup(parsed.backup, 'merge');
    expect(await shape()).toEqual(once);
    expect(await db.outbox.count()).toBe(queued);
  });

  it('queues everything for sync so the other devices get it', async () => {
    await accountWithData();
    const parsed = parseBackup(JSON.stringify(await exportBackup()));
    if (!parsed.ok) throw new Error(parsed.reason);
    await wipe(B);
    await completeOnboarding({ nickname: 'x', university: 'ITB' });
    await db.outbox.clear();
    await importBackup(parsed.backup, 'replace');

    const queued = new Set((await db.outbox.toArray()).map((o) => `${o.table}:${o.rowId}`));
    for (const table of ['semesters', 'courses', 'components', 'items', 'tasks'] as const) {
      for (const row of await live(table)) expect(queued.has(`${table}:${row.id}`)).toBe(true);
    }
    expect(queued.has(`profiles:${B}`)).toBe(true);
  });

  it('hides what is on the device but not in the file, as a delete that syncs', async () => {
    const { semester: kept } = await accountWithData();
    const backup = await exportBackup();
    const extra = await createSemester({ name: 'Cuma di perangkat ini' });

    await importBackup(backup, 'replace');

    expect((await live('semesters')).map((s) => s.id)).toEqual([kept.id]);
    const hidden = await db.semesters.get(extra.id);
    expect(hidden?.deletedAt).not.toBeNull();
    expect((await db.outbox.toArray()).some((o) => o.rowId === extra.id)).toBe(true);
  });

  it('brings back a row that was deleted here but is in the file', async () => {
    const { course } = await accountWithData();
    const backup = await exportBackup();
    await deleteCourse(course.id);
    await importBackup(backup, 'replace');
    expect((await live('courses')).map((c) => c.id)).toContain(course.id);
    expect((await live('items')).length).toBe(backup.tables.items.length);
  });
});

describe('importing next to what is there (merge)', () => {
  it('adds what is missing and keeps what is only here', async () => {
    await accountWithData();
    const backup = await exportBackup();
    await wipe(A);
    await completeOnboarding({ nickname: 'Sudah ada', university: 'ITB' });
    const mine = await createSemester({ name: 'Punyaku' });

    await importBackup(backup, 'merge');

    const names = (await live('semesters')).map((s) => s.name).sort();
    expect(names).toEqual(['Punyaku', 'Semester 1']);
    expect((await live('courses')).length).toBe(1);
    expect(mine.id).toBeDefined();
    // the profile of the device is not replaced by a merge
    expect((await db.profiles.get(A))?.nickname).toBe('Sudah ada');
  });

  it('only overwrites a row when the file has the newer version', async () => {
    const { semester } = await accountWithData();
    const backup = await exportBackup();

    // here: renamed after the backup was made, so the device is newer
    await updateSemester(semester.id, { name: 'Diubah sesudah cadangan' });
    await importBackup(backup, 'merge');
    expect((await db.semesters.get(semester.id))?.name).toBe('Diubah sesudah cadangan');

    // the file is newer than the device
    const newer: Backup = structuredClone(backup);
    newer.tables.semesters[0]!.name = 'Dari file yang baru';
    newer.tables.semesters[0]!.updatedAt = '2999-01-01T00:00:00.000Z';
    await importBackup(newer, 'merge');
    expect((await db.semesters.get(semester.id))?.name).toBe('Dari file yang baru');
  });

  it('does not resurrect something deleted after the backup was made', async () => {
    const { course } = await accountWithData();
    const backup = await exportBackup();
    await deleteCourse(course.id);
    await importBackup(backup, 'merge');
    expect((await live('courses')).length).toBe(0);
  });
});

describe('parseBackup', () => {
  const reason = (text: string) => {
    const r = parseBackup(text);
    return r.ok ? 'ok' : r.reason;
  };

  it('says why a file is no good', async () => {
    await accountWithData();
    const good = await exportBackup();

    expect(reason('halo bukan json')).toBe('not-json');
    expect(reason('{"hello":1}')).toBe('not-nilaiku');
    expect(reason('[1,2,3]')).toBe('not-nilaiku');
    expect(reason(JSON.stringify({ ...good, schemaVersion: BACKUP_VERSION + 1 }))).toBe(
      'newer-version',
    );
    const broken: Backup = structuredClone(good);
    (broken.tables.courses[0] as unknown as { sks: string }).sks = 'banyak';
    expect(reason(JSON.stringify(broken))).toBe('invalid');
  });

  it('refuses rows that point at something that is not in the file', async () => {
    await accountWithData();
    const good = await exportBackup();

    const noSemester: Backup = structuredClone(good);
    noSemester.tables.semesters = [];
    expect(reason(JSON.stringify(noSemester))).toBe('invalid');

    const noComponent: Backup = structuredClone(good);
    noComponent.tables.components = [];
    expect(reason(JSON.stringify(noComponent))).toBe('invalid');
  });

  it('refuses the same id twice in one table', async () => {
    await accountWithData();
    const good = await exportBackup();
    const twice: Backup = structuredClone(good);
    twice.tables.semesters.push(twice.tables.semesters[0]!);
    expect(reason(JSON.stringify(twice))).toBe('invalid');
  });

  it('lets a task lose a link to something that is not in the file instead of refusing everything', async () => {
    const { task } = await accountWithData();
    const good = await exportBackup();
    const dangling: Backup = structuredClone(good);
    dangling.tables.items = dangling.tables.items.filter((i) => i.id !== task.itemId);
    const parsed = parseBackup(JSON.stringify(dangling));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.backup.tables.tasks[0]?.itemId).toBeUndefined();
  });
});

describe('summarize', () => {
  it('counts what is in the file, for the question before importing', async () => {
    await accountWithData();
    const backup = await exportBackup();
    expect(summarize(backup)).toEqual({
      semesters: 1,
      courses: 1,
      components: 5,
      items: 2,
      tasks: 1,
      exportedAt: backup.exportedAt,
    });
  });
});
