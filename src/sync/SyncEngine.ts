import { db } from '@/db/db';
import { pull } from './pull';
import { push, retryRejected } from './push';
import { setSync } from './status';
import type { SyncClient } from './types';

interface Options {
  intervalMs: number;
  /** Quiet time after a local write before uploading. */
  debounceMs: number;
  isOnline: () => boolean;
  /** False while the app is not on screen. */
  isVisible: () => boolean;
  /** Nobody touched the app for this long: it stops asking until someone does. */
  idleMs: number;
  now: () => number;
}

const DEFAULTS: Options = {
  intervalMs: 30_000,
  debounceMs: 2_000,
  isOnline: () => typeof navigator === 'undefined' || navigator.onLine !== false,
  isVisible: () => typeof document === 'undefined' || document.visibilityState !== 'hidden',
  idleMs: 5 * 60_000,
  now: () => Date.now(),
};

const looksOffline = (message: string) => /fetch|network|offline/i.test(message);

/**
 * Keeps Dexie and the Neon database in step: on start, every 30 seconds while the app is on
 * screen, when she comes back to it, when the connection comes back, and shortly after a local
 * write. The UI never waits for any of it.
 * Nothing runs while the app is hidden or untouched for 5 minutes: Neon's free plan counts the hours
 * its database is awake, and an app asking every 30 seconds would keep it awake all day.
 */
export class SyncEngine {
  private opts: Options;
  private running = false;
  private again = false;
  private stopped = true;
  private lastTouch = 0;
  private debounce: ReturnType<typeof setTimeout> | null = null;
  private interval: ReturnType<typeof setInterval> | null = null;

  constructor(
    private client: SyncClient,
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
  /** Someone is using the app. The first touch after a quiet spell catches up with the other device. */
  touch = () => {
    const wasIdle = this.opts.now() - this.lastTouch >= this.opts.idleMs;
    this.lastTouch = this.opts.now();
    if (wasIdle) this.wake();
  };
  /** Asks the server, but only while someone is looking at the app and using it. */
  wake = () => {
    if (this.opts.isVisible() && this.opts.now() - this.lastTouch < this.opts.idleMs) {
      void this.syncNow();
    }
  };
  private onVisible = () => {
    if (!this.opts.isVisible()) return;
    this.lastTouch = this.opts.now(); // coming back to the app counts as using it
    this.wake();
  };
  private onOffline = () => setSync({ status: 'offline' });

  start() {
    if (!this.stopped) return;
    this.stopped = false;
    this.lastTouch = this.opts.now();
    void retryRejected().then(() => this.syncNow()); // every start gives turned-down rows one more go
    this.interval = setInterval(this.wake, this.opts.intervalMs);
    db.outbox.hook('creating', this.onWrite);
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.onOnline);
      window.addEventListener('offline', this.onOffline);
      document.addEventListener('visibilitychange', this.onVisible);
      for (const type of ['pointerdown', 'keydown', 'scroll'])
        document.addEventListener(type, this.touch, { passive: true, capture: true });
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
      document.removeEventListener('visibilitychange', this.onVisible);
      for (const type of ['pointerdown', 'keydown', 'scroll'])
        document.removeEventListener(type, this.touch, { capture: true });
    }
  }
}
