import type { SyncClient, SyncResult } from '../types';

type Row = Record<string, unknown> & { id: string; updated_at: string };

/** An in-memory stand-in for the server tables: it keeps rows and stamps updated_at itself. */
export class FakeServer {
  tables: Record<string, Map<string, Row>> = {};
  /** Seconds since 2026-01-01; every write moves it forward, like the server clock. */
  private clock = 0;
  /** Set to make the next calls fail like a dropped connection. */
  failWith: string | null = null;
  upserts: { table: string; ids: string[] }[] = [];
  /** How many downloads (selects) were asked for. */
  pulls = 0;
  /** Ids the database turns down for good (row-level security, a broken constraint), like Postgres would. */
  rejectIds = new Set<string>();
  /** Like row-level security: an upsert onto a row that belongs to someone else is turned down. */
  rls = false;
  /** Runs inside upsert, before it finishes: lets a test edit data "during" a push. */
  onUpsert: (() => Promise<void>) | null = null;

  private stamp() {
    return new Date(Date.UTC(2026, 0, 1) + ++this.clock * 1000).toISOString();
  }
  rows(table: string): Row[] {
    return [...(this.tables[table] ?? new Map()).values()];
  }
  /** Writes rows the way another device's push would. */
  seed(table: string, rows: object[]) {
    const at = this.stamp(); // one statement, one timestamp, like Postgres now()
    const map = (this.tables[table] ??= new Map());
    for (const r of rows as Row[]) map.set(r.id, { ...r, updated_at: at });
  }

  client(): SyncClient {
    return {
      from: (table) => ({
        upsert: async (rows) => {
          if (this.failWith) return { error: { message: this.failWith } };
          // one bad row fails the whole statement, and nothing of it is written
          const taken = (rows as Row[]).some((r) => {
            const there = this.tables[table]?.get(r.id);
            return this.rls && there && there.user_id !== r.user_id;
          });
          if (taken || (rows as Row[]).some((r) => this.rejectIds.has(r.id))) {
            return {
              error: { message: 'new row violates row-level security policy', code: '42501' },
            };
          }
          await this.onUpsert?.();
          this.seed(table, rows);
          this.upserts.push({ table, ids: (rows as Row[]).map((r) => r.id) });
          return { error: null };
        },
        select: () => ({
          gte: (_col, since) => ({
            order: () => ({
              limit: async (n): Promise<SyncResult<Record<string, unknown>[]>> => {
                this.pulls++;
                if (this.failWith) return { error: { message: this.failWith } };
                const data = this.rows(table)
                  .filter((r) => r.updated_at >= since)
                  .sort((a, b) => a.updated_at.localeCompare(b.updated_at))
                  .slice(0, n);
                return { data, error: null };
              },
            }),
          }),
        }),
      }),
    };
  }
}
