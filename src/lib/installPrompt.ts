import { useSyncExternalStore } from 'react';

interface InstallEvent extends Event {
  prompt(): Promise<void>;
}

// The browser fires this once, early, so it is caught here (main.tsx imports this file at start).
let waiting: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    waiting = e as InstallEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    waiting = null;
    installed = true;
    emit();
  });
}

export type InstallState = 'installed' | 'available' | 'ios' | 'other';

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;
const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const read = (): InstallState => {
  if (installed || isStandalone()) return 'installed';
  if (waiting) return 'available';
  return isIos() ? 'ios' : 'other';
};

/** Can the app be installed here, and how: the browser's own prompt, iOS steps, or the browser menu. */
export const useInstallState = (): InstallState =>
  useSyncExternalStore(subscribe, read, () => 'other');

/** Opens the browser's install dialog (only while the state is "available"). */
export async function installApp(): Promise<void> {
  const event = waiting;
  if (!event) return;
  waiting = null;
  emit();
  await event.prompt();
}
