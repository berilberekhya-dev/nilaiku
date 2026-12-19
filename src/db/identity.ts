import type { ID } from './types';

/** Rows written before anyone signs in belong to the guest; sign-in re-owns them (M4). */
export const GUEST_ID = 'guest';

// The signed-in account is remembered on this device, so the app can open as that account right
// away, even with no connection, instead of waiting for the network to say who it is.
const ACCOUNT_KEY = 'nilaiku-account';

export interface RememberedAccount {
  id: ID;
  email: string | null;
}

export function readAccount(): RememberedAccount | null {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(ACCOUNT_KEY);
    return raw ? (JSON.parse(raw) as RememberedAccount) : null;
  } catch {
    return null;
  }
}

export function rememberAccount(account: RememberedAccount | null): void {
  if (typeof localStorage === 'undefined') return;
  if (account) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
  else localStorage.removeItem(ACCOUNT_KEY);
}

let current: ID = readAccount()?.id ?? GUEST_ID;
const listeners = new Set<() => void>();

export const getUserId = (): ID => current;

export const setUserId = (id: ID): void => {
  if (id === current) return;
  current = id;
  listeners.forEach((l) => l());
};

/** For screens that must follow a change of who is signed in. */
export const subscribeUserId = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
