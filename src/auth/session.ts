import { db } from '@/db/db';
import { clearLocalData, hasLeftoverData } from '@/db/guest';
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

/** Sign-out she asked for: this device keeps nothing of the account. Throws when the server could not be reached. */
export async function signOutHere(serverSignOut: () => Promise<unknown>): Promise<void> {
  signingOut = true;
  try {
    engine?.stop(); // nothing may be uploaded while the device is being emptied
    try {
      await serverSignOut();
    } catch (e) {
      engine?.start(); // still signed in on the server: nothing is removed here either
      throw e;
    }
    await clearLocalData();
    endLogin();
  } finally {
    signingOut = false;
  }
}

/**
 * The login ended without her pressing "Keluar" (revoked on another device, account deleted).
 * With nothing waiting to upload, and nothing on the device that belongs to nobody signed in (what
 * she entered as a guest and has not decided about), the server has everything, so this device is
 * cleared like after a sign-out. Otherwise the rows stay, and the next sign-in asks about them.
 */
export async function loginLost(): Promise<void> {
  if (signingOut) return; // a sign-out she asked for is already doing this
  const account = readAccount();
  if (!account) {
    endLogin(); // another tab cleaned up: just stop acting as that account in this one
    return;
  }
  const waiting = await db.outbox.count();
  const undecided = await hasLeftoverData(account.id);
  // wipe first, forget the account after: a page closed half way repeats this at the next start
  if (waiting === 0 && !undecided) await clearLocalData();
  endLogin();
}
