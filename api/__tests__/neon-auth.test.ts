import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { handle } from '../neon-auth';

// The function stands between the browser and Neon Auth. A fake Neon Auth records what reaches it.

interface Seen {
  method?: string;
  url?: string;
  headers: IncomingMessage['headers'];
  body: string;
}
let seen: Seen;
let server: Server;
let upstreamUrl: string;
let answer: (res: import('node:http').ServerResponse) => void;

beforeAll(async () => {
  server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    seen = { method: req.method, url: req.url, headers: req.headers, body };
    answer(res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  upstreamUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/neondb/auth`;
});
afterAll(() => new Promise((resolve) => server.close(resolve)));

const ok = (res: import('node:http').ServerResponse) => {
  res.setHeader('content-type', 'application/json');
  res.end('null');
};
const call = (path: string, init: RequestInit = {}) =>
  handle(new Request(`https://nilaiku.example${path}`, init), upstreamUrl);

describe('the sign-in function', () => {
  it('asks Neon Auth for the part after /neon-auth and keeps the query, the cookie and the origin', async () => {
    answer = ok;
    const res = await call('/api/neon-auth?p=get-session&neon_auth_session_verifier=v', {
      headers: {
        cookie: '__Secure-neon-auth.session_token=abc',
        origin: 'https://nilaiku.example',
      },
    });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('null');
    expect(seen.url).toBe('/neondb/auth/get-session?neon_auth_session_verifier=v');
    expect(seen.headers.cookie).toBe('__Secure-neon-auth.session_token=abc');
    expect(seen.headers.origin).toBe('https://nilaiku.example');
  });

  it('works out the path itself when it is asked straight, under either address', async () => {
    answer = ok;
    await call('/neon-auth/sign-in/email-otp?x=1');
    expect(seen.url).toBe('/neondb/auth/sign-in/email-otp?x=1');
    await call('/api/neon-auth/get-session');
    expect(seen.url).toBe('/neondb/auth/get-session');
  });

  it('hands a POST body on as it is', async () => {
    answer = ok;
    const body = JSON.stringify({ email: 'tes@example.com', otp: '123456' });
    await call('/api/neon-auth?p=sign-in/email-otp', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    });
    expect(seen.method).toBe('POST');
    expect(seen.body).toBe(body);
    expect(seen.headers['content-type']).toBe('application/json');
  });

  it('does not hand on the headers that name this site (Neon Auth turns X-Forwarded-Host away)', async () => {
    answer = ok;
    await call('/api/neon-auth?p=get-session', {
      headers: {
        'x-forwarded-host': 'nilaiku.example',
        'x-forwarded-port': '443',
        forwarded: 'for=1.2.3.4;host=nilaiku.example',
        'x-vercel-id': 'sin1::abc',
        'accept-encoding': 'gzip, br',
        'x-forwarded-for': '1.2.3.4',
        'x-forwarded-proto': 'https',
      },
    });
    for (const name of ['x-forwarded-host', 'x-forwarded-port', 'forwarded', 'x-vercel-id']) {
      expect(seen.headers[name], name).toBeUndefined();
    }
    expect(seen.headers.host).toMatch(/^127\.0\.0\.1:/); // addressed to Neon Auth, not to this site
    expect(seen.headers['x-forwarded-for']).toBe('1.2.3.4'); // the visitor's address still reaches it
    expect(seen.headers['x-forwarded-proto']).toBe('https');
  });

  it('brings every Set-Cookie and the other headers back, and the status', async () => {
    answer = (res) => {
      res.statusCode = 200;
      res.setHeader('set-cookie', [
        '__Secure-neon-auth.session_token=abc; Path=/; HttpOnly; Secure; SameSite=None',
        'other=1; Path=/',
      ]);
      res.setHeader('set-auth-jwt', 'a.b.c');
      res.setHeader('cache-control', 'no-store');
      res.end('{"ok":true}');
    };
    const res = await call('/api/neon-auth?p=sign-in/email-otp', { method: 'POST', body: '{}' });
    expect(res.headers.getSetCookie()).toEqual([
      '__Secure-neon-auth.session_token=abc; Path=/; HttpOnly; Secure; SameSite=None',
      'other=1; Path=/',
    ]);
    expect(res.headers.get('set-auth-jwt')).toBe('a.b.c');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ ok: true });
  });

  it("passes Neon Auth's errors on unchanged", async () => {
    answer = (res) => {
      res.statusCode = 400;
      res.setHeader('content-type', 'application/json');
      res.end('{"message":"Invalid OTP","code":"INVALID_OTP"}');
    };
    const res = await call('/api/neon-auth?p=sign-in/email-otp', { method: 'POST', body: '{}' });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ message: 'Invalid OTP', code: 'INVALID_OTP' });
  });

  it('gives back a compressed answer in a form the browser can read', async () => {
    answer = (res) => {
      res.setHeader('content-type', 'application/json');
      res.setHeader('content-encoding', 'gzip');
      res.end(gzipSync('{"zipped":true}'));
    };
    const res = await call('/api/neon-auth?p=get-session');
    expect(res.headers.get('content-encoding')).toBeNull();
    expect(await res.json()).toEqual({ zipped: true });
  });

  it('leaves a redirect for the browser to follow', async () => {
    answer = (res) => {
      res.statusCode = 302;
      res.setHeader('location', 'https://accounts.google.test/signin');
      res.end();
    };
    const res = await call('/api/neon-auth?p=callback/google');
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('https://accounts.google.test/signin');
  });

  it('refuses other methods and paths that climb out of the sign-in address', async () => {
    expect((await call('/api/neon-auth?p=get-session', { method: 'DELETE' })).status).toBe(405);
    expect((await call('/api/neon-auth?p=../../secret')).status).toBe(400);
    expect((await call('/api/neon-auth?p=a\\b')).status).toBe(400);
  });

  it('says so when Neon Auth does not answer', async () => {
    const res = await handle(
      new Request('https://nilaiku.example/api/neon-auth?p=get-session'),
      'http://127.0.0.1:1/x',
    );
    expect(res.status).toBe(502);
  });
});
