import { matchRoutes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { NAV } from '../nav';
import { routes } from '../routes';

describe('navigation', () => {
  it.each(NAV)('$to opens a real page, not the 404', ({ to }) => {
    const matches = matchRoutes(routes, to);
    expect(matches).not.toBeNull();
    expect(matches!.at(-1)!.route.path).not.toBe('*');
  });

  it('knows every screen from the plan', () => {
    const paths = [
      '/masuk',
      '/mulai',
      '/',
      '/nilai',
      '/nilai/s1',
      '/nilai/s1/c1',
      '/tugas',
      '/santai',
      '/pengaturan',
      '/privasi',
    ];
    for (const path of paths) {
      const matches = matchRoutes(routes, path);
      expect(matches?.at(-1)?.route.path, path).not.toBe('*');
    }
  });

  it('sends unknown addresses to the friendly 404', () => {
    expect(matchRoutes(routes, '/ngawur')?.at(-1)?.route.path).toBe('*');
  });
});
