import { z } from 'zod';
import { db } from './db';
import { getUserId } from './identity';
import { isLive, nowIso, save, type Row } from './repo/core';
import { schemas } from './schemas';
import type { Component, Course, Item, Profile, Semester, Task } from './types';

/** Bump when the file layout changes; old files then get their own reader. */
export const BACKUP_VERSION = 1;

export interface Backup {
  app: 'nilaiku';
  schemaVersion: number;
  exportedAt: string;
  tables: {
    semesters: Semester[];
    courses: Course[];
    components: Component[];
    items: Item[];
    tasks: Task[];
    profile: Profile | null;
  };
}

const DATA_TABLES = ['semesters', 'courses', 'components', 'items', 'tasks'] as const;

/** Everything the signed-in person owns on this device, as one file's worth of data. */
export async function exportBackup(): Promise<Backup> {
  const me = getUserId();
  const mine = async <T extends { userId: string; deletedAt: string | null }>(rows: Promise<T[]>) =>
    (await rows).filter((r) => isLive(r) && r.userId === me);
  const [semesters, courses, components, items, tasks, profile] = await Promise.all([
    mine(db.semesters.toArray()),
    mine(db.courses.toArray()),
    mine(db.components.toArray()),
    mine(db.items.toArray()),
    mine(db.tasks.toArray()),
    db.profiles.get(me),
  ]);
  return {
    app: 'nilaiku',
    schemaVersion: BACKUP_VERSION,
    exportedAt: nowIso(),
    tables: { semesters, courses, components, items, tasks, profile: profile ?? null },
  };
}

export type BackupProblem = 'not-json' | 'not-nilaiku' | 'newer-version' | 'invalid';
export type ParseResult =
  { ok: true; backup: Backup } | { ok: false; reason: BackupProblem; detail?: string };

const tablesSchema = z.object({
  semesters: z.array(schemas.semesters),
  courses: z.array(schemas.courses),
  components: z.array(schemas.components),
  items: z.array(schemas.items),
  tasks: z.array(schemas.tasks),
  profile: schemas.profiles.nullable(),
});

const invalid = (detail: string): ParseResult => ({ ok: false, reason: 'invalid', detail });

/** Reads and checks a backup file's text. Never throws: the reason says what is wrong with it. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not-json' };
  }
  const head = raw as { app?: unknown; schemaVersion?: unknown; exportedAt?: unknown } | null;
  if (typeof head !== 'object' || head === null || head.app !== 'nilaiku') {
    return { ok: false, reason: 'not-nilaiku' };
  }
  if (typeof head.schemaVersion !== 'number' || typeof head.exportedAt !== 'string') {
    return invalid('schemaVersion');
  }
  // a newer app may lay the file out differently, so do not guess at it
  if (head.schemaVersion > BACKUP_VERSION) return { ok: false, reason: 'newer-version' };

  const parsed = tablesSchema.safeParse((raw as { tables?: unknown }).tables);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return invalid(issue ? `${issue.path.join('.')}: ${issue.message}` : 'tables');
  }
  const tables = parsed.data as Backup['tables'];

  const problem = checkLinks(tables);
  if (problem) return invalid(problem);
  return {
    ok: true,
    backup: {
      app: 'nilaiku',
      schemaVersion: head.schemaVersion,
      exportedAt: head.exportedAt,
      tables,
    },
  };
}

/**
 * Every row must have its parent in the same file, and ids must be unique. A task or a retake
 * that points at something missing just loses that link, like when the target is deleted.
 * Returns a message for the first real problem, and fixes the harmless ones in place.
 */
function checkLinks(t: Backup['tables']): string | null {
  const ids = {} as Record<(typeof DATA_TABLES)[number], Set<string>>;
  for (const table of DATA_TABLES) {
    ids[table] = new Set(t[table].map((r) => r.id));
    if (ids[table].size !== t[table].length) return `${table}: id ganda`;
  }
  const parents: [rows: { id: string }[], key: string, of: Set<string>][] = [
    [t.courses, 'semesterId', ids.semesters],
    [t.components, 'courseId', ids.courses],
    [t.items, 'componentId', ids.components],
  ];
  for (const [rows, key, of] of parents) {
    if (rows.some((r) => !of.has((r as unknown as Record<string, string>)[key]!))) {
      return `${key}: induk tidak ada di file`;
    }
  }
  for (const course of t.courses) {
    if (course.isRetakeOf && !ids.courses.has(course.isRetakeOf)) course.isRetakeOf = undefined;
  }
  for (const task of t.tasks) {
    if (task.courseId && !ids.courses.has(task.courseId)) task.courseId = undefined;
    if (task.itemId && !ids.items.has(task.itemId)) task.itemId = undefined;
  }
  return null;
}

/** What is in a file, for the question before importing. */
export const summarize = (b: Backup) => ({
  semesters: b.tables.semesters.length,
  courses: b.tables.courses.length,
  components: b.tables.components.length,
  items: b.tables.items.length,
  tasks: b.tables.tasks.length,
  exportedAt: b.exportedAt,
});

/**
 * A file from another account (or from the guest) must not reuse its row ids: they may still be on
 * the server under the old owner, and the database rejects an id that is someone else's. The new
 * id is worked out from the new owner and the old id, so importing the same file twice meets the
 * same rows instead of making copies.
 */
async function idFor(owner: string, old: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${owner}:${old}`);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  hash[6] = (hash[6]! & 0x0f) | 0x40; // version 4 layout, so it is a normal-looking uuid
  hash[8] = (hash[8]! & 0x3f) | 0x80;
  const hex = [...hash.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function withOwnIds(t: Backup['tables'], me: string): Promise<Backup['tables']> {
  const ids = new Map<string, string>();
  for (const table of DATA_TABLES) {
    for (const r of t[table]) ids.set(r.id, await idFor(me, r.id));
  }
  const to = (id: string) => ids.get(id) ?? id;
  const opt = (id?: string) => (id === undefined ? undefined : to(id));
  return {
    ...t,
    semesters: t.semesters.map((r) => ({ ...r, id: to(r.id) })),
    courses: t.courses.map((r) => ({
      ...r,
      id: to(r.id),
      semesterId: to(r.semesterId),
      isRetakeOf: opt(r.isRetakeOf),
    })),
    components: t.components.map((r) => ({ ...r, id: to(r.id), courseId: to(r.courseId) })),
    items: t.items.map((r) => ({ ...r, id: to(r.id), componentId: to(r.componentId) })),
    tasks: t.tasks.map((r) => ({
      ...r,
      id: to(r.id),
      courseId: opt(r.courseId),
      itemId: opt(r.itemId),
    })),
  };
}

export type ImportMode = 'merge' | 'replace';

/**
 * Puts a backup on this device under the signed-in account, in one transaction.
 * merge: adds what is missing and takes the file's version of a row only when it is newer,
 *        keeps everything else, and leaves the profile alone.
 * replace: makes the data match the file; rows that are not in it are hidden (a delete that syncs).
 * Every row is queued for sync, so the other devices follow.
 */
export async function importBackup(backup: Backup, mode: ImportMode): Promise<void> {
  const me = getUserId();
  // her own file keeps its ids (importing it again is the same rows); anyone else's gets new ones
  const mine = DATA_TABLES.every((table) => backup.tables[table].every((r) => r.userId === me));
  const tables = mine ? backup.tables : await withOwnIds(backup.tables, me);
  await db.transaction(
    'rw',
    [db.semesters, db.courses, db.components, db.items, db.tasks, db.profiles, db.outbox],
    async () => {
      for (const table of DATA_TABLES) {
        const incoming = (tables[table] as Row[]).map((r) => ({
          ...r,
          userId: me,
          deletedAt: null,
        }));
        if (mode === 'replace') {
          const keep = new Set(incoming.map((r) => r.id));
          const gone = await db
            .table(table)
            .filter((r: Row) => isLive(r) && r.userId === me && !keep.has(r.id))
            .toArray();
          const at = nowIso();
          await save(
            table,
            gone.map((r: Row) => ({ ...r, deletedAt: at })),
          );
          await save(table, incoming);
        } else {
          const here = await db.table(table).bulkGet(incoming.map((r) => r.id));
          await save(
            table,
            incoming.filter((r, i) => !here[i] || here[i].updatedAt < r.updatedAt),
          );
        }
      }
      const profile = backup.tables.profile;
      const hasProfile = (await db.profiles.get(me)) !== undefined;
      if (profile && (mode === 'replace' || !hasProfile)) {
        await save('profiles', [{ ...profile, id: me, userId: me, deletedAt: null }]);
      }
    },
  );
}
