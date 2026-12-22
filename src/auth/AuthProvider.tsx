import { useEffect, useRef, useState, type ReactNode } from 'react';
import { adoptGuestData, hasLeftoverData } from '@/db/guest';
import { readAccount, rememberAccount, setUserId, type RememberedAccount } from '@/db/identity';
import { GuestUpgradeDialog } from '@/features/auth/GuestUpgradeDialog';
import { SyncEngine } from '@/sync/SyncEngine';
import { AuthContext, type Auth } from './AuthContext';
import {
  authClient,
  configured,
  deleteMyData,
  isNetworkProblem,
  statusOf,
  syncClient,
} from './neon';
import { currentEngine, loginLost, setEngine, signOutHere } from './session';

interface Who extends RememberedAccount {
  /** The name Google (or sign-up) knows her by, when there is one. */
  name: string | null;
}

type SessionData = {
  user: { id: string; email?: string | null; name?: string | null };
} | null;

function whoFrom(data: SessionData | undefined): Who | null {
  if (!data) return null;
  const { id, email, name } = data.user;
  const mail = email ?? null;
  const own = name?.trim();
  // a "name" that is only the start of her email address is no name
  return { id, email: mail, name: own && own !== mail?.split('@')[0] ? own : null };
}

const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'failed');

/** Session, sign-in and sign-out, and the sync engine that runs while someone is signed in. */
export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined: not known yet. The account remembered on this device stands in for it, so the app
  // opens as that account at once, also offline, while the connection is checked.
  const [who, setWho] = useState<Who | null | undefined>(configured ? undefined : null);
  const [remembered, setRemembered] = useState<RememberedAccount | null>(readAccount);
  const [askAboutGuestData, setAsk] = useState(false);
  const user: RememberedAccount | null = who
    ? { id: who.id, email: who.email }
    : who === undefined
      ? remembered
      : null;
  const userId = user?.id;
  const isSignedIn = !!user;
  const signedIn = useRef(isSignedIn);
  useEffect(() => {
    signedIn.current = isSignedIn;
  }, [isSignedIn]);

  const signedInAs = (next: Who) => {
    const account = { id: next.id, email: next.email };
    rememberAccount(account);
    setRemembered(account);
    setWho(next);
  };

  useEffect(() => {
    const client = authClient;
    if (!client) return;
    let alive = true;
    const check = async () => {
      try {
        const { data } = await client.getSession();
        const next = whoFrom(data);
        if (!alive) return;
        if (next) return signedInAs(next);
      } catch (e) {
        // only "no connection": she carries on from this device as the account it remembers
        if (isNetworkProblem(e) && readAccount()) return;
      }
      if (!alive) return;
      void loginLost();
      setWho(null);
    };
    void check();
    // signed out on another device or tab, or the sign-in ran out, while the app was in the background
    const onShow = () => {
      if (document.visibilityState === 'visible' && signedIn.current) void check();
    };
    document.addEventListener('visibilitychange', onShow);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onShow);
    };
  }, []);

  useEffect(() => {
    if (!userId || !syncClient) return;
    setUserId(userId);
    const running = new SyncEngine(syncClient, userId);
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

  const serverSignOut = async () => void (await authClient?.signOut());

  const auth: Auth = {
    configured,
    status: user ? 'signedIn' : who === undefined ? 'loading' : 'guest',
    email: user?.email ?? null,
    displayName: who?.name ?? null,
    googleEnabled: configured && import.meta.env.VITE_GOOGLE_SIGN_IN === 'true',
    signInWithGoogle: async () => {
      if (!authClient) return 'not configured';
      try {
        await authClient.signIn.social({
          provider: 'google',
          callbackURL: `${window.location.origin}/`,
        });
        return null;
      } catch (e) {
        return messageOf(e);
      }
    },
    sendEmailCode: async (email) => {
      if (!authClient) return 'not configured';
      try {
        await authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' });
        return null;
      } catch (e) {
        return statusOf(e) === 429 ? 'too many' : messageOf(e);
      }
    },
    verifyEmailCode: async (email, code) => {
      if (!authClient) return 'not configured';
      try {
        await authClient.signIn.emailOtp({ email, otp: code.trim() });
        const next = whoFrom((await authClient.getSession()).data);
        if (!next) return 'no session';
        signedInAs(next);
        return null;
      } catch (e) {
        return messageOf(e);
      }
    },
    signOut: async () => {
      try {
        await signOutHere(serverSignOut);
        setWho(null);
        return null;
      } catch (e) {
        return messageOf(e); // no connection: nothing was removed, she is still signed in
      }
    },
    syncNow: async () => void (await currentEngine()?.syncNow({ retry: true })),
    deleteAccount: async () => {
      if (!configured) return 'not configured';
      const error = await deleteMyData();
      if (error) return error;
      // the data is gone from the server: the device is emptied even if the sign-out call fails
      await signOutHere(() => serverSignOut().catch(() => undefined));
      setWho(null);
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
