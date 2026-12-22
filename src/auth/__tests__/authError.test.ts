import { describe, expect, it } from 'vitest';
import { parseAuthError } from '../authError';

// Neon Auth sends a failed or cancelled sign-in back to the app with the reason in the address.
describe('parseAuthError', () => {
  it('knows an expired or used sign-in (the reason can be in the part after # too)', () => {
    expect(parseAuthError('?error=token_expired', '')).toBe('expired');
    expect(
      parseAuthError('', '#error=access_denied&error_description=Link+is+invalid+or+expired'),
    ).toBe('expired');
  });

  it('knows she cancelled at Google (the reason can also be in the part after ?)', () => {
    expect(parseAuthError('?error=access_denied&error_description=User+denied+access', '')).toBe(
      'cancelled',
    );
  });

  it('calls any other failure "other"', () => {
    expect(parseAuthError('?error=server_error&error_description=boom', '')).toBe('other');
    expect(parseAuthError('?error=state_mismatch', '')).toBe('other');
    expect(parseAuthError('', '#error=unexpected_failure')).toBe('other');
  });

  it('says nothing for an ordinary address, or for a successful sign-in coming back', () => {
    expect(parseAuthError('', '')).toBeNull();
    expect(parseAuthError('?tab=papan', '#access_token=a.b.c&refresh_token=r')).toBeNull();
  });
});
