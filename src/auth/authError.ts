// Supabase sends a failed or cancelled sign-in back to the app with the reason in the address:
// "#error=access_denied&error_code=otp_expired&..." for a magic link, "?error=access_denied&..."
// for Google. The sign-in page shows a kind message for it.

export type AuthErrorKind = 'expired' | 'cancelled' | 'other';

const KEY = 'nilaiku-auth-error';

/** What went wrong according to the address, or null when it is not a failed sign-in. */
export function parseAuthError(search: string, hash: string): AuthErrorKind | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  new URLSearchParams(search).forEach((value, key) => {
    if (!params.has(key)) params.set(key, value);
  });
  const error = params.get('error');
  if (!error) return null;
  const description = (params.get('error_description') ?? '').toLowerCase();
  if (params.get('error_code') === 'otp_expired' || /expired|invalid/.test(description)) {
    return 'expired';
  }
  return error === 'access_denied' ? 'cancelled' : 'other';
}

/**
 * Run once at start, before anything else reads the address: keeps the reason for the sign-in
 * page (the app redirects away from this address) and cleans the address.
 */
export function captureAuthError(): void {
  const kind = parseAuthError(location.search, location.hash);
  if (!kind) return;
  sessionStorage.setItem(KEY, kind);
  history.replaceState(null, '', location.pathname);
}

/** The kept reason, once: asking again gives nothing. */
export function takeAuthError(): AuthErrorKind | null {
  const kind = sessionStorage.getItem(KEY) as AuthErrorKind | null;
  sessionStorage.removeItem(KEY);
  return kind;
}
