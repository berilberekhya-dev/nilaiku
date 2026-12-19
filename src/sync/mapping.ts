import { schemas } from '@/db/schemas';
import type { TableName } from '@/db/db';

/** Tables in the order they must be pushed: parents before the rows that point at them. */
export const TABLES = [
  'semesters',
  'courses',
  'components',
  'items',
  'tasks',
  'profiles',
] as const satisfies readonly TableName[];

type LocalRow<T extends TableName> = ReturnType<(typeof schemas)[T]['parse']>;

const snake = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const camel = (key: string) => key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

/**
 * A Dexie row as the server wants it: snake_case, every column present (null when empty, so a
 * cleared field is cleared on the server too), and without device-only fields like plannedScore.
 */
export function toRow(table: TableName, local: object): Record<string, unknown> {
  const row = local as Record<string, unknown>;
  return Object.fromEntries(
    Object.keys(schemas[table].shape).map((key) => [snake(key), row[key] ?? null]),
  );
}

/** A server row as a validated Dexie row. Throws when it does not look right. */
export function fromRow<T extends TableName>(table: T, remote: object): LocalRow<T> {
  const camelKeys = Object.fromEntries(
    Object.entries(remote).map(([key, value]) => [camel(key), value]),
  );
  return schemas[table].parse(camelKeys) as LocalRow<T>;
}
