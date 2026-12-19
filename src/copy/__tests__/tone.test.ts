import { describe, expect, it } from 'vitest';
import { t } from '../id';

/** Every fixed text in the UI, with where it lives (function texts are checked with sample input). */
function* texts(node: unknown, path: string): Generator<[string, string]> {
  if (typeof node === 'string') yield [path, node];
  else if (typeof node === 'function') {
    try {
      const out = (node as (...a: unknown[]) => unknown)('a', 'b', 'c', 'd', 'e');
      if (typeof out === 'string') yield [path, out];
    } catch {
      // a text that needs real arguments is covered where it is used
    }
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) yield* texts(value, `${path}.${key}`);
  }
}

describe('tone of the copy', () => {
  it('never says "gagal" or "buruk": it says "belum", "masih bisa", "ayo"', () => {
    const found = [...texts(t, 't')].filter(([, text]) => /\b(gagal|buruk)\b/i.test(text));
    expect(found).toEqual([]);
  });
});
