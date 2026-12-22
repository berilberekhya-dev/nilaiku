import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { BackgroundBlobs } from '@/components/decor/BackgroundBlobs';
import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { LiveSelly } from '@/components/mascot/LiveSelly';
import { Button } from '@/components/ui/Button';
import { ErrorCard } from '@/components/ui/ErrorCard';
import { Field, inputClass } from '@/components/ui/Field';
import { takeAuthError } from '@/auth/authError';
import { useAuth } from '@/auth/useAuth';
import { t } from '@/copy/id';
import { db } from '@/db/db';

/** Google's own four-color G, as their sign-in guidelines ask. */
const GoogleG = () => (
  <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

const looksLikeEmail = (s: string) => /^\S+@\S+\.\S+$/.test(s);

export function SignInPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [codeProblem, setCodeProblem] = useState(false);
  // why the last sign-in did not work, when the address brought her back with a reason
  const [comingBack] = useState(takeAuthError);

  if (auth.status === 'loading') return <BouncingCellLoader />;
  if (auth.status === 'signedIn') return <Navigate to="/" replace />;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    if (!looksLikeEmail(address)) return setProblem(t.auth.invalidEmail);
    setBusy(true);
    setProblem(null);
    const error = await auth.sendEmailCode(address);
    setBusy(false);
    if (error) setProblem(error === 'too many' ? t.auth.tooMany : t.auth.sendFailed);
    else setSentTo(address);
  };
  const withCode = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setCodeProblem(false);
    const error = await auth.verifyEmailCode(sentTo!, code);
    setBusy(false);
    if (error) setCodeProblem(true);
  };
  const withGoogle = async () => {
    setProblem(null);
    const error = await auth.signInWithGoogle();
    if (error) setProblem(t.auth.googleFailed);
  };
  const tryAsGuest = async () => {
    await db.meta.put({ key: 'guestChosen', value: true });
    navigate('/mulai');
  };

  return (
    <main className="relative grid min-h-dvh place-items-center px-4 py-10">
      <BackgroundBlobs />
      <div className="sticker relative z-10 grid w-full max-w-md gap-5 rounded-card bg-card p-6">
        <div className="flex items-center gap-4">
          <LiveSelly size={88} className="shrink-0" />
          <div>
            <h1 className="font-heading text-3xl">{t.app.name}</h1>
            <p className="text-muted">{t.auth.tagline}</p>
          </div>
        </div>

        {comingBack && (
          <ErrorCard title={t.auth.problemTitle}>
            <p>
              {comingBack === 'expired'
                ? t.auth.linkExpired
                : comingBack === 'cancelled'
                  ? t.auth.cancelled
                  : t.auth.signInFailed}
            </p>
          </ErrorCard>
        )}

        {!auth.configured ? (
          <p className="rounded-2xl bg-sunshine/40 px-4 py-2">{t.auth.notConfigured}</p>
        ) : sentTo ? (
          <div className="grid gap-3" role="status">
            <h2 className="font-heading text-2xl">{t.auth.sentTitle}</h2>
            <p>{t.auth.sentBody(sentTo)}</p>
            <form onSubmit={withCode} noValidate className="grid gap-3">
              <Field label={t.auth.codeLabel} hint={t.auth.codeHint}>
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className={inputClass}
                />
              </Field>
              {codeProblem && (
                <p role="alert" className="rounded-xl bg-coral/30 px-3 py-1 text-sm">
                  {t.auth.codeWrong}
                </p>
              )}
              <Button type="submit" disabled={busy || code.trim().length < 6}>
                {t.auth.codeSubmit}
              </Button>
            </form>
            <Button
              variant="secondary"
              className="justify-self-start"
              onClick={() => setSentTo(null)}
            >
              {t.auth.otherEmail}
            </Button>
          </div>
        ) : (
          <form onSubmit={send} noValidate className="grid gap-4">
            {auth.googleEnabled && (
              <>
                <Button type="button" variant="secondary" onClick={() => void withGoogle()}>
                  <GoogleG />
                  {t.auth.signInGoogle}
                </Button>
                <p className="text-center text-muted">{t.auth.or}</p>
              </>
            )}
            <Field label={t.auth.emailLabel} error={problem ?? undefined}>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                className={inputClass}
              />
            </Field>
            <Button type="submit" disabled={busy}>
              {busy ? t.auth.sending : t.auth.signInEmail}
            </Button>
          </form>
        )}

        <Button variant="ghost" onClick={tryAsGuest}>
          {t.auth.guest}
        </Button>
      </div>
    </main>
  );
}
