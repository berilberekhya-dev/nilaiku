import { createContext } from 'react';

export interface Auth {
  /** false when the app has no Neon settings: guest only. */
  configured: boolean;
  status: 'loading' | 'guest' | 'signedIn';
  email: string | null;
  /** Her name from Google, when she signed in with it. */
  displayName: string | null;
  /** The Google button shows only once the app is told Google sign-in is set up. */
  googleEnabled: boolean;
  /** Hands over to Google; the page leaves, so only a failure comes back (as a message). */
  signInWithGoogle: () => Promise<string | null>;
  /** Signs in with the six-digit code from the email. Returns an error message, or null when it worked. */
  verifyEmailCode: (email: string, code: string) => Promise<string | null>;
  /** Emails her a six-digit code. Returns an error message ('too many' when asked too often), or null when it is on its way. */
  sendEmailCode: (email: string) => Promise<string | null>;
  /** Returns an error message, or null when she is out (it fails while offline, with nothing removed). */
  signOut: () => Promise<string | null>;
  syncNow: () => Promise<void>;
  /** Returns an error message, or null when the account is gone. */
  deleteAccount: () => Promise<string | null>;
}

export const AuthContext = createContext<Auth | null>(null);
