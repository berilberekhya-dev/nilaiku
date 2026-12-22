// Hands sign-in requests on to Neon Auth, so the browser only ever talks to this site: Safari throws
// away the cookies of another website. A plain rewrite in vercel.json is not enough: Vercel adds an
// X-Forwarded-Host header and Neon Auth turns that away with "Invalid hostname header".

/** This project's Neon Auth address. A public address, not a secret; the NEON_AUTH_URL setting in Vercel wins. */
const AUTH_URL =
  'https://ep-wandering-bread-bit1glls.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth';

/** Not handed on: the headers that name this site, and the ones that belong to one connection. */
const NOT_FORWARDED =
  /^(host|connection|keep-alive|transfer-encoding|content-length|accept-encoding|upgrade|te|trailer|forwarded|x-forwarded-(host|port|server)|x-vercel-.*)$/i;
const NOT_RETURNED =
  /^(connection|keep-alive|transfer-encoding|content-length|content-encoding|upgrade|te|trailer)$/i;

const json = (status: number, error: string) =>
  new Response(JSON.stringify({ error }), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

export async function handle(request: Request, authUrl: string): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, POST' } });
  }
  const url = new URL(request.url);
  // vercel.json passes the part after /neon-auth as ?p=; asked straight, it is in the path
  const path = url.searchParams.get('p') ?? url.pathname.replace(/^\/(api\/)?neon-auth\/?/, '');
  url.searchParams.delete('p');
  if (/(^|[/\\])\.\.([/\\]|$)/.test(path) || path.includes('\\')) return json(400, 'bad path');
  const target = `${authUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}${url.search}`;

  const headers = new Headers();
  for (const [name, value] of request.headers)
    if (!NOT_FORWARDED.test(name)) headers.set(name, value);
  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: request.method === 'POST' ? await request.arrayBuffer() : undefined,
      redirect: 'manual', // a redirect is for the browser to follow, not for us
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return json(502, 'Neon Auth did not answer');
  }

  const out = new Headers();
  for (const [name, value] of upstream.headers) {
    if (!NOT_RETURNED.test(name) && name.toLowerCase() !== 'set-cookie') out.append(name, value);
  }
  for (const cookie of upstream.headers.getSetCookie()) out.append('set-cookie', cookie);
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

export default {
  fetch: (request: Request) => handle(request, process.env.NEON_AUTH_URL || AUTH_URL),
};
