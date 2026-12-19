import { db } from '@/db/db';
import { pull } from './pull';
import { push, retryRejected } from './push';
import { subscribeToOwnRows } from './realtime';
import { setSync } from './status';
import type { RealtimeClient, SyncClient } from './types';

interface Options {
  intervalMs: number;
  /** Quiet time after a local write before uploading. */
  debounceMs: number;
  /** Quiet time after a change from another device before downloading. */
  realtimeDebounceMs: number;
  isOnline: () => boolean;
}

const DEFAULTS: Options = {
  intervalMs: 30_000,
  debounceMs: 2_000,
  realtimeDebounceMs: 300,
  isOnline: () => typeof navigator === 'undefined' || navigator.onLine !== false,
};

const looksOffline = (message: string) => /fetch|network|offline/i.test(message);

/**
 * Keeps Dexie and Supabase in step: on start, every 30 seconds, when the connection comes back,
 * shortly after a local write, and early when another device changes something.
 * The UI never waits for any of it.
 */
export class SyncEngine {
  private opts: Options;
  private running = false;
  private again = false;
  private stopped = true;
  private debounce: ReturnType<typeof setTimeout> | null = null;
  private interval: ReturnType<typeof setInterval> | null = null;
  private stopRealtime: (() => void) | null = null;

  constructor(
    private client: SyncClient,
    private realtime: RealtimeClient | null,
    private userId: string,
    options: Partial<Options> = {},
  ) {
    this.opts = { ...DEFAULTS, ...options };
  }

  /**
   * Upload everything queued, then download what changed. One run at a time.
   * `retry`: she pressed the retry button, so rows the database turned down are tried once more.
   */
  async syncNow({ retry = false }: { retry?: boolean } = {}): Promise<void> {
    if (this.running) {
      this.again = true; // something changed mid-run: go around once more
      return;
    }
    if (!this.opts.isOnline()) {
      setSync({ status: 'offline' });
      return;
    }
    this.running = true;
    setSync({ status: 'syncing', error: null });
    try {
      if (retry) await retryRejected();
      do {
        this.again = false;
        while ((await push(this.client, this.userId)) > 0);
        await pull(this.client);
      } while (this.again);
      // rows the database turned down are not lost, but they are not synced either: say so
      const stuck = await db.outbox.filter((e) => !!e.rejected).toArray();
      setSync(
        stuck.length > 0
          ? {
              status: 'error',
              error: `${stuck.length} change(s) turned down by the server: ${stuck[0]!.rejected}`,
            }
          : { status: 'synced', lastSyncedAt: new Date().toISOString() },
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setSync(looksOffline(message) ? { status: 'offline' } : { status: 'error', error: message });
    } finally {
      this.running = false;
    }
  }

  /** Sync after a quiet moment; repeated calls restart the wait. */
  schedule(ms = this.opts.debounceMs) {
    if (this.stopped) return;
    if (this.debounce) clearTimeout(this.debounce);
    this.debounce = setTimeout(() => {
      this.debounce = null;
      void this.syncNow();
    }, ms);
  }

  private onWrite = () => void setTimeout(() => this.schedule(), 0); // after the write's transaction
  private onOnline = () => void this.syncNow();
  private onOffline = () => setSync({ status: 'offline' });

  start() {
    if (!this.stopped) return;
    this.stopped = false;
    void retryRejected().then(() => this.syncNow()); // every start gives turned-down rows one more go
    this.interval = setInterval(() => void this.syncNow(), this.opts.intervalMs);
    db.outbox.hook('creating', this.onWrite);
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.onOnline);
      window.addEventListener('offline', this.onOffline);
    }
    if (this.realtime) {
      this.stopRealtime = subscribeToOwnRows(this.realtime, this.userId, () =>
        this.schedule(this.opts.realtimeDebounceMs),
      );
    }
  }

  stop() {
    this.stopped = true;
    if (this.debounce) clearTimeout(this.debounce);
    if (this.interval) clearInterval(this.interval);
    this.debounce = this.interval = null;
    db.outbox.hook('creating').unsubscribe(this.onWrite);
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.onOnline);
      window.removeEventListener('offline', this.onOffline);
    }
    this.stopRealtime?.();
    this.stopRealtime = null;
  }
}
