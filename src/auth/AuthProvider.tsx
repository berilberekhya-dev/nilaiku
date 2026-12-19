import type { Session } from '@supabase/supabase-js';
import { useEffect, useState, type ReactNode } from 'react';
import { adoptGuestData, clearLocalData, hasGuestData } from '@/db/guest';
import { GUEST_ID, setUserId } from '@/db/identity';
import { GuestUpgradeDialog } from '@/features/auth/GuestUpgradeDialog';
import { SyncEngine } from '@/sync/SyncEngine';
import { setSync } from '@/sync/status';
import { AuthContext, type Auth } from './AuthContext';
import { supabase, syncClient } from './supabase';

let engine: SyncEngine | null = null;

async function signOut() {
  engine?.stop();
  engine = null;
  await supabase?.auth.signOut();
  await clearLocalData();
  setUserId(GUEST_ID);
  setSync({ status: 'synced', lastSyncedAt: null, error: null });
}

/** Session, sign-in and sign-out, and the sync engine that runs while someone is signed in. */
export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined: still finding out whether someone is signed in
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  const [askAboutGuestData, setAsk] = useState(false);
  const userId = session?.user.id;

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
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
      if (await hasGuestData()) setAsk(true);
      else await adoptGuestData(userId, { keepData: true }); // only the profile can be left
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
    status: session === undefined ? 'loading' : session ? 'signedIn' : 'guest',
    email: session?.user.email ?? null,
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
