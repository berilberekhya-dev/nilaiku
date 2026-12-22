import { createAuthClient } from '@neon/auth';
import { NeonPostgrestClient, fetchWithToken } from '@neon/postgrest-js';
import type { SyncClient } from '@/sync/types';

/** The public address of the Data API (Neon console, Data API page). Never a password or key. */
const dataApiUrl = import.meta.env.VITE_NEON_DATA_API_URL as string | undefined;

/**
 * Sign-in is asked through this app's own address, which hands the request on to Neon Auth
 * (the function api/neon-auth.ts on the live site, vite.config.ts while developing). Safari drops the cookies of a
 * website that is not the one you are on, so asking Neon directly would not stay signed in.
 */
export const AUTH_PATH = '/neon-auth';

/** Without the Data API address the app runs as a local-only guest app. */
export const configured = !!dataApiUrl && typeof window !== 'undefined';

export const authClient = configured
  ? createAuthClient(`${window.location.origin}${AUTH_PATH}`)
  : null;

/** The token the Data API checks. Neon's client keeps it fresh: it lasts about 15 minutes. */
async function token(): Promise<string | null> {
  const { data } = await authClient!.getSession();
  return data?.session.token ?? null;
}

const dataClient = configured
  ? new NeonPostgrestClient({
      dataApiUrl: dataApiUrl!,
      options: { global: { fetch: fetchWithToken(token) } },
    })
  : null;

/** The sync code sees the Data API through the few calls it needs (the one cast, at the boundary). */
export const syncClient = dataClient as unknown as SyncClient | null;

/** Removes everything the signed-in student has on the server. Returns an error message or null. */
export async function deleteMyData(): Promise<string | null> {
  const { error } = await dataClient!.rpc('delete_my_account');
  return error ? error.message : null;
}

/** The HTTP status behind a failed call, or null when the connection itself dropped. */
export function statusOf(e: unknown): number | null {
  const err = e as { error?: { status?: unknown }; status?: unknown } | null;
  const status = err?.error?.status ?? err?.status;
  return typeof status === 'number' ? status : null;
}

/** A failure that only means "no connection right now" (or the server is having a moment). */
export const isNetworkProblem = (e: unknown): boolean => {
  const status = statusOf(e);
  return status === null || status >= 500;
};
