import type { ColorKey } from './colors';
import { prefersReducedMotion } from './motion';
import { sound } from './sound';

export interface Seen {
  has(key: string): boolean;
  add(key: string): void;
}

/** Confetti at most once per key (an item, a task), and never under reduced motion. */
export function createCelebrator(
  seen: Seen,
  fire: (color: ColorKey) => void,
  reduced: () => boolean,
) {
  return (key: string, color: ColorKey) => {
    if (reduced() || seen.has(key)) return;
    seen.add(key);
    fire(color);
  };
}

const HEX: Record<ColorKey, string> = {
  mint: '#5ED6B0',
  sky: '#6EC1FF',
  sunshine: '#FFD166',
  coral: '#FF7A85',
  grape: '#A38BFF',
  bubblegum: '#FF9BD2',
  stone: '#D9D3E3',
};
const KEY = 'nilaiku-celebrated';
const read = (): string[] => JSON.parse(localStorage.getItem(KEY) ?? '[]');
const stored: Seen = {
  has: (k) => read().includes(k),
  add: (k) => localStorage.setItem(KEY, JSON.stringify([...read(), k].slice(-500))),
};

/** The real thing: canvas-confetti, loaded only when the first celebration happens. */
export const celebrate = (key: string, color: ColorKey) =>
  createCelebrator(
    stored,
    (c) => {
      sound.play('chime');
      void import('canvas-confetti').then((m) =>
        m.default({
          particleCount: 90,
          spread: 70,
          origin: { y: 0.7 },
          colors: [HEX[c], HEX.sunshine, HEX.bubblegum],
          disableForReducedMotion: true,
        }),
      );
    },
    () => prefersReducedMotion(),
  )(key, color);
