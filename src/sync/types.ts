/** The few Data API calls the sync code uses, so tests can swap in a fake server. */
export interface SyncResult<T = unknown> {
  data?: T | null;
  /** `code` is Postgres' own error code when the database itself said no (empty for a dropped connection). */
  error: { message: string; code?: string } | null;
}

export interface SyncClient {
  from(table: string): {
    upsert(rows: object[], options?: { onConflict?: string }): PromiseLike<SyncResult>;
    select(columns: string): {
      gte(
        column: string,
        value: string,
      ): {
        order(
          column: string,
          options: { ascending: boolean },
        ): { limit(n: number): PromiseLike<SyncResult<Record<string, unknown>[]>> };
      };
    };
  };
}
