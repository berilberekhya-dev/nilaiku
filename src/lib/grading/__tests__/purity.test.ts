import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The engine stays pure: no React, Dexie, Supabase or UI. The only non-relative import allowed
// is a type-only import of the plain data types from db/types.
const dir = fileURLToPath(new URL('..', import.meta.url));
const files = readdirSync(dir).filter((f) => f.endsWith('.ts'));

describe('grading engine purity', () => {
  it('finds the engine files', () => {
    expect(files.length).toBeGreaterThanOrEqual(10);
  });

  it.each(files)('%s only imports from the engine and db types', (file) => {
    const statements =
      readFileSync(dir + file, 'utf8').match(/^(?:import|export)\s[^;]*?from\s+['"][^'"]+['"]/gm) ??
      [];
    for (const statement of statements) {
      const spec = /from\s+['"]([^'"]+)['"]/.exec(statement)![1]!;
      if (spec.startsWith('./')) continue;
      expect(spec, statement).toBe('@/db/types');
      expect(statement, statement).toMatch(/^import type /);
    }
  });
});
