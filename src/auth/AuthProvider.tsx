import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { useEffect, useState, type ReactNode } from 'react';
import { db } from '@/db/db';
import { adoptGuestData, clearLocalData, hasLeftoverData } from '@/db/guest';
import {
  GUEST_ID,
  readAccount,
  rememberAccount,
  setUserId,
  type RememberedAccount,
} from '@/db/identity';
import { GuestUpgradeDialog } from '@/features/auth/GuestUpgradeDialog';
import { SyncEngine } from '@/sync/SyncEngine';
import { setSync } from '@/sync/status';
import { AuthContext, type Auth } from './AuthContext';
import { supabase, syncClient } from './supabase';

let engine: SyncEngine | null = null;

/** The login is over on this device: stop syncing and go back to being nobody in particular. */
function endLogin() {
  engine?.stop();
  engine = null;
  rememberAccount(null);
  setUserId(GUEST_ID);
  setSync({ status: 'synced', lastSyncedAt: null, error: null });
}

async function signOut() {
  endLogin();
  await supabase?.auth.signOut();
  await clearLocalData();
}

/**
 * The login ended without her pressing "Keluar" (revoked on another device, account deleted).
 * With nothing waiting to upload the server has everything, so this device is cleared like after
 * a sign-out. Otherwise the unsent changes stay, and the next sign-in asks what to do with them.
 */
async function loginLost() {
  if (!readAccount()) return; // a sign-out she asked for already took care of it
  const waiting = await db.outbox.count();
  endLogin();
  if (waiting === 0) await clearLocalData();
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
    engine = running;
    running.start();
    void (async () => {
      await running.syncNow(); // first pull: we now know what the account already holds
      if (await hasLeftoverData(userId)) setAsk(true);
      else await adoptGuestData(userId, { keepData: true }); // only a profile can be left
    })();
    return () => {
      running.stop();
      if (engine === running) engine = null;
    };
  }, [userId]);

  const choose = async (keepData: boolean) => {
    setAsk(false);
    if (!userId) return;
    await adoptGuestData(userId, { keepData });
    await engine?.syncNow();
  };

  const auth: Auth = {
    configured: supabase !== null,
    status: user ? 'signedIn' : session === undefined ? 'loading' : 'guest',
    email: user?.email ?? null,
    googleEnabled: supabase !== null && import.meta.env.VITE_GOOGLE_SIGN_IN === 'true',
    signInWithGoogle: async () => {
      if (!supabase) return 'not configured';
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/` },
      });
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
    signOut,
    syncNow: async () => void (await engine?.syncNow()),
    deleteAccount: async () => {
      if (!supabase) return 'not configured';
      const { error } = await supabase.rpc('delete_my_account');
      if (error) return error.message;
      await signOut();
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
