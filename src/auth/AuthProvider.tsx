import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { useEffect, useState, type ReactNode } from 'react';
import { adoptGuestData, hasLeftoverData } from '@/db/guest';
import { readAccount, rememberAccount, setUserId, type RememberedAccount } from '@/db/identity';
import { GuestUpgradeDialog } from '@/features/auth/GuestUpgradeDialog';
import { SyncEngine } from '@/sync/SyncEngine';
import { AuthContext, type Auth } from './AuthContext';
import { currentEngine, loginLost, setEngine, signOutHere } from './session';
import { supabase, syncClient } from './supabase';

/** The name Google (or the email provider) knows her by, if the session carries one. */
function nameFrom(session: Session | null | undefined): string | null {
  const meta = session?.user.user_metadata as { full_name?: unknown; name?: unknown } | undefined;
  const name = meta?.full_name ?? meta?.name;
  return typeof name === 'string' && name.trim() ? name.trim() : null;
}

/** Session, sign-in and sign-out, and the sync engine that runs while someone is signed in. */
export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined: not known yet. The account remembered on this device stands in for it, so the app
  // opens as that account at once, also offline, while the connection is checked.
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  const [remembered, setRemembered] = useState<RememberedAccount | null>(readAccount);
  const [askAboutGuestData, setAsk] = useState(false);
  const user: RememberedAccount | null = session
    ? { id: session.user.id, email: session.user.email ?? null }
    : session === undefined
      ? remembered
      : null;
  const userId = user?.id;

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (data.session) return setSession(data.session);
      // not renewed only because there is no connection: she carries on from this device
      if (error && isAuthRetryableFetchError(error) && readAccount()) return;
      void loginLost();
      setSession(null);
    });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (next) {
        const account = { id: next.user.id, email: next.user.email ?? null };
        rememberAccount(account);
        setRemembered(account);
        setSession(next);
      } else if (event === 'SIGNED_OUT') {
        void loginLost();
        setSession(null);
      }
      // any other event without a session is the start-up check, which getSession() settles
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId || !syncClient) return;
    setUserId(userId);
    const running = new SyncEngine(syncClient, syncClient, userId);
    setEngine(running);
    running.start();
    void (async () => {
      await running.syncNow(); // first pull: we now know what the account already holds
      if (await hasLeftoverData(userId)) setAsk(true);
      else await adoptGuestData(userId, { keepData: true }); // only a profile can be left
    })();
    return () => {
      running.stop();
      if (currentEngine() === running) setEngine(null);
    };
  }, [userId]);

  const choose = async (keepData: boolean) => {
    setAsk(false);
    if (!userId) return;
    await adoptGuestData(userId, { keepData });
    await currentEngine()?.syncNow();
  };

  const auth: Auth = {
    configured: supabase !== null,
    status: user ? 'signedIn' : session === undefined ? 'loading' : 'guest',
    email: user?.email ?? null,
    displayName: nameFrom(session),
    googleEnabled: supabase !== null && import.meta.env.VITE_GOOGLE_SIGN_IN === 'true',
    signInWithGoogle: async () => {
      if (!supabase) return 'not configured';
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/` },
      });
      return error ? error.message : null;
    },
    verifyEmailCode: async (email, code) => {
      if (!supabase) return 'not configured';
      const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
      return error ? error.message : null;
    },
    signInWithEmail: async (email) => {
      if (!supabase) return 'not configured';
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/` },
      });
      return error ? error.message : null;
    },
    signOut: () => signOutHere(async () => void (await supabase?.auth.signOut())),
    syncNow: async () => void (await currentEngine()?.syncNow({ retry: true })),
    deleteAccount: async () => {
      if (!supabase) return 'not configured';
      const { error } = await supabase.rpc('delete_my_account');
      if (error) return error.message;
      await signOutHere(async () => void (await supabase?.auth.signOut()));
      return null;
    },
  };

  return (
    <AuthContext.Provider value={auth}>
      {children}
      <GuestUpgradeDialog
        open={askAboutGuestData}
        onKeep={() => void choose(true)}
        onDiscard={() => void choose(false)}
        onLater={() => setAsk(false)}
      />
    </AuthContext.Provider>
  );
}
