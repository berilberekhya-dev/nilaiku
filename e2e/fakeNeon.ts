import type { Page, Route } from '@playwright/test';

// A stand-in for Neon, shared by the browser tests: sign-in as Neon Auth answers it (Better Auth
// underneath, reached through the app's own /neon-auth address, as on the live site) and the Data
// API. Playwright answers the requests inside the browser, so nothing here is ever reached.

/** The Data API address the test builds are made with. */
export const DATA_API = 'https://ep-fake.apirest.us-east-2.aws.neon.tech/neondb/rest/v1';
export const DATA_ORIGIN = new URL(DATA_API).origin;
const REST_PATH = new URL(DATA_API).pathname;
/** Where "Masuk dengan Google" sends the page. */
export const GOOGLE_PAGE = 'https://accounts.google.test/signin';

export const USER = { id: '44444444-4444-4444-8444-444444444444', email: 'tes@example.com' };
export const OTHER = { id: '55555555-5555-4555-8555-555555555555', email: 'lain@example.com' };
export const CODE = '123456'; // the code the fake email carries

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
/** What the Data API checks: Neon Auth's token for this user (the fake does not sign it). */
const jwt = (sub: string) => {
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub, role: 'authenticated', iat: now, exp: now + 900 })}.x`;
};

export interface Who {
  id: string;
  email: string;
  name?: string;
}

export interface Backend {
  /** Who the sign-in service says is signed in (its cookie, in effect). */
  session: Who | null;
  /** The session a return from Google brings (asked for with the verifier in the address). */
  googleReturn: Who | null;
  /** "Who is signed in?" and "sign me out" fail like a dropped connection. */
  offline: boolean;
  /** Asking for a code gets "too many requests". */
  tooMany: boolean;
  failWrites: boolean;
  codes: string[];
  verifies: { email: string; otp: string }[];
  social: Record<string, unknown>[];
  signOuts: number;
  posts: { table: string; rows: Record<string, unknown>[] }[];
  /** The Authorization header of every Data API request. */
  tokens: (string | undefined)[];
  rpcs: string[];
}

export async function mockBackend(page: Page): Promise<Backend> {
  const backend: Backend = {
    session: null,
    googleReturn: null,
    offline: false,
    tooMany: false,
    failWrites: false,
    codes: [],
    verifies: [],
    social: [],
    signOuts: 0,
    posts: [],
    tokens: [],
    rpcs: [],
  };
  const json = (route: Route, status: number, body: unknown, headers: object = {}) =>
    route.fulfill({
      status,
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  const stamp = '2026-01-01T00:00:00.000Z';
  const userOf = (w: Who) => ({
    id: w.id,
    email: w.email,
    name: w.name ?? '',
    emailVerified: true,
    image: null,
    createdAt: stamp,
    updatedAt: stamp,
  });

  // sign-in, as Neon Auth answers it (Better Auth underneath), reached through the app's own address
  await page.route('**/neon-auth/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/neon-auth/, '');
    if (path === '/get-session') {
      if (backend.offline) return route.abort('internetdisconnected');
      if (url.searchParams.has('neon_auth_session_verifier') && backend.googleReturn) {
        backend.session = backend.googleReturn;
      }
      const who = backend.session;
      if (!who) return json(route, 200, null);
      return json(
        route,
        200,
        {
          session: {
            id: 'session-1',
            token: 'opaque-session-token',
            userId: who.id,
            expiresAt: '2099-01-01T00:00:00.000Z',
            createdAt: stamp,
            updatedAt: stamp,
          },
          user: userOf(who),
        },
        { 'set-auth-jwt': jwt(who.id) },
      );
    }
    if (path === '/email-otp/send-verification-otp') {
      if (backend.tooMany) {
        return json(route, 429, { code: 'RATE_LIMITED', message: 'Too many requests' });
      }
      backend.codes.push(req.postDataJSON().email);
      return json(route, 200, { success: true });
    }
    if (path === '/sign-in/email-otp') {
      const body = req.postDataJSON() as { email: string; otp: string };
      backend.verifies.push(body);
      if (body.otp !== CODE)
        return json(route, 400, { code: 'INVALID_OTP', message: 'Invalid OTP' });
      backend.session = { ...USER, email: body.email };
      return json(route, 200, { token: 'opaque-session-token', user: userOf(backend.session) });
    }
    if (path === '/sign-in/social') {
      backend.social.push(req.postDataJSON());
      return json(route, 200, { url: GOOGLE_PAGE, redirect: true });
    }
    if (path === '/sign-out') {
      if (backend.offline) return route.abort('internetdisconnected');
      backend.session = null;
      backend.signOuts++;
      return json(route, 200, { success: true });
    }
    return json(route, 404, {});
  });

  // the Data API, which only ever sees the token
  await page.route(`${GOOGLE_PAGE}*`, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Google</p>' }),
  );
  await page.route(`${DATA_ORIGIN}/**`, async (route) => {
    const req = route.request();
    const { pathname } = new URL(req.url());
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': '*',
      'access-control-allow-headers': req.headers()['access-control-request-headers'] ?? '*',
    };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    backend.tokens.push(req.headers()['authorization']);
    if (pathname === `${REST_PATH}/rpc/delete_my_account`) {
      backend.rpcs.push('delete_my_account');
      return route.fulfill({ status: 204, headers: cors });
    }
    if (pathname.startsWith(`${REST_PATH}/`)) {
      const table = pathname.split('/').pop()!;
      if (req.method() === 'GET') return json(route, 200, [], cors);
      if (backend.failWrites) return json(route, 500, { message: 'boom' }, cors);
      backend.posts.push({ table, rows: req.postDataJSON() });
      return json(route, 201, [], cors);
    }
    return json(route, 404, {}, cors);
  });
  return backend;
}
