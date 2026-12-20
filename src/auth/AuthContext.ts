import { createContext } from 'react';

export interface Auth {
  /** false when the app has no Supabase settings: guest only. */
  configured: boolean;
  status: 'loading' | 'guest' | 'signedIn';
  email: string | null;
  /** Her name from Google, when she signed in with it. */
  displayName: string | null;
  /** The Google button shows only once the provider is switched on in Supabase. */
  googleEnabled: boolean;
  /** Hands over to Google; the page leaves, so only a failure comes back (as a message). */
  signInWithGoogle: () => Promise<string | null>;
  /** Signs in with the six-digit code from the email. Returns an error message, or null when it worked. */
  verifyEmailCode: (email: string, code: string) => Promise<string | null>;
  /** Sends the magic link. Returns an error message, or null when the email is on its way. */
  signInWithEmail: (email: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  /** Returns an error message, or null when the account is gone. */
  deleteAccount: () => Promise<string | null>;
}

export const AuthContext = createContext<Auth | null>(null);
