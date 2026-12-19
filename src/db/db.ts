import Dexie, { type EntityTable } from 'dexie';
import type { Component, Course, ID, Item, Profile, Semester, Task } from './types';

export type TableName = 'semesters' | 'courses' | 'components' | 'items' | 'tasks' | 'profiles';

/** One pending change waiting to be pushed to the server. Deletes are soft, so they are upserts. */
export interface OutboxEntry {
  seq?: number;
  table: TableName;
  rowId: ID;
  op: 'upsert' | 'delete';
  at: string;
  /** The database turned this row down for good; it is skipped (not dropped) until she retries. */
  rejected?: string;
}

export interface MetaEntry {
  key: string;
  value: unknown;
}

class NilaikuDB extends Dexie {
  semesters!: EntityTable<Semester, 'id'>;
  courses!: EntityTable<Course, 'id'>;
  components!: EntityTable<Component, 'id'>;
  items!: EntityTable<Item, 'id'>;
  tasks!: EntityTable<Task, 'id'>;
  profiles!: EntityTable<Profile, 'id'>;
  outbox!: EntityTable<OutboxEntry, 'seq'>;
  meta!: EntityTable<MetaEntry, 'key'>;

  constructor() {
    super('nilaiku');
    this.version(1).stores({
      semesters: 'id, userId, order, updatedAt',
      courses: 'id, userId, semesterId, order, updatedAt',
      components: 'id, userId, courseId, order, updatedAt',
      items: 'id, userId, componentId, order, dueDate, updatedAt',
      tasks: 'id, userId, status, courseId, itemId, dueDate, order, updatedAt',
      profiles: 'id',
      outbox: '++seq, table, rowId',
      meta: 'key', // lastPulledAt per table, device prefs
    });
  }
}

export const db = new NilaikuDB();
