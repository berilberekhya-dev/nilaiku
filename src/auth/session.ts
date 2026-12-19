import { db } from '@/db/db';
import { clearLocalData } from '@/db/guest';
import { GUEST_ID, readAccount, rememberAccount, setUserId } from '@/db/identity';
import type { SyncEngine } from '@/sync/SyncEngine';
import { setSync } from '@/sync/status';

// The sync engine that runs while someone is signed in, shared by the provider and the clean-ups.
let engine: SyncEngine | null = null;
export const currentEngine = (): SyncEngine | null => engine;
export const setEngine = (next: SyncEngine | null): void => {
  engine = next;
};

/** The login is over on this device: stop syncing and go back to being nobody in particular. */
function endLogin() {
  engine?.stop();
  engine = null;
  rememberAccount(null);
  setUserId(GUEST_ID);
  setSync({ status: 'synced', lastSyncedAt: null, error: null });
}

let signingOut = false;

/** Sign-out she asked for: this device keeps nothing of the account. */
export async function signOutHere(serverSignOut: () => Promise<unknown>): Promise<void> {
  signingOut = true;
  try {
    engine?.stop(); // nothing may be uploaded while the device is being emptied
    await serverSignOut();
    await clearLocalData();
    endLogin();
  } finally {
    signingOut = false;
  }
}

/**
 * The login ended without her pressing "Keluar" (revoked on another device, account deleted).
 * With nothing waiting to upload the server has everything, so this device is cleared like after
 * a sign-out. Otherwise the unsent changes stay, and the next sign-in asks what to do with them.
 */
export async function loginLost(): Promise<void> {
  if (signingOut || !readAccount()) return; // a sign-out she asked for, or another tab, did it
  const waiting = await db.outbox.count();
  // wipe first, forget the account after: a page closed half way repeats this at the next start
  if (waiting === 0) await clearLocalData();
  endLogin();
}
