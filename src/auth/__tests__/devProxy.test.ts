import { createServer as listen, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';

// While developing, the dev server hands /neon-auth on to Neon Auth (api/neon-auth.ts does the same on
// the live site). The cookie and the origin must reach Neon, and its Set-Cookie must come back.

interface Seen {
  url?: string;
  cookie?: string;
  origin?: string;
  host?: string;
}
const seen: Seen[] = [];
let upstream: Server;
let dev: ViteDevServer;
let devPort: number;
let upstreamPort: number;

beforeAll(async () => {
  upstream = listen((req, res) => {
    seen.push({
      url: req.url,
      cookie: req.headers.cookie,
      origin: req.headers.origin,
      host: req.headers.host,
    });
    res.setHeader('set-cookie', ['__Secure-neon-auth.session_token=abc; Path=/; HttpOnly; Secure']);
    res.setHeader('content-type', 'application/json');
    res.end('null');
  });
  await new Promise<void>((resolve) => upstream.listen(0, '127.0.0.1', resolve));
  upstreamPort = (upstream.address() as AddressInfo).port;
  process.env.NEON_AUTH_URL = `http://127.0.0.1:${upstreamPort}/neondb/auth`;
  dev = await createServer({
    configFile: 'vite.config.ts',
    logLevel: 'silent',
    server: { port: 0, host: '127.0.0.1', hmr: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  await dev.listen();
  devPort = (dev.httpServer!.address() as AddressInfo).port;
}, 60_000);

afterAll(async () => {
  delete process.env.NEON_AUTH_URL;
  await dev?.close();
  await new Promise((resolve) => upstream?.close(resolve));
});

const get = (path: string, headers: Record<string, string>) =>
  new Promise<{ status: number; headers: Record<string, unknown>; body: string }>(
    (resolve, reject) => {
      request({ host: '127.0.0.1', port: devPort, path, headers }, (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, body }));
      })
        .on('error', reject)
        .end();
    },
  );

describe('the dev server hands /neon-auth on to Neon Auth', () => {
  it('under the Auth URL, keeping the query, the cookie and the origin, and brings Set-Cookie back', async () => {
    const res = await get('/neon-auth/get-session?neon_auth_session_verifier=v', {
      cookie: '__Secure-neon-auth.session_token=old',
      origin: 'http://localhost:5173',
    });
    expect(res.status).toBe(200);
    expect(res.body).toBe('null');
    expect(res.headers['set-cookie']).toEqual([
      '__Secure-neon-auth.session_token=abc; Path=/; HttpOnly; Secure',
    ]);
    expect(seen.at(-1)).toMatchObject({
      url: '/neondb/auth/get-session?neon_auth_session_verifier=v',
      cookie: '__Secure-neon-auth.session_token=old',
      origin: 'http://localhost:5173',
    });
    expect(seen.at(-1)!.host).toBe(`127.0.0.1:${upstreamPort}`); // addressed to Neon, not to the dev server
  });

  it('leaves every other address to the app', async () => {
    const before = seen.length;
    const res = await get('/some/page', {});
    expect(seen.length).toBe(before);
    expect(res.status).toBeLessThan(500);
  });
});
