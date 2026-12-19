import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { BackgroundBlobs } from '@/components/decor/BackgroundBlobs';
import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { LiveSelly } from '@/components/mascot/LiveSelly';
import { Button } from '@/components/ui/Button';
import { Field, inputClass } from '@/components/ui/Field';
import { useAuth } from '@/auth/useAuth';
import { t } from '@/copy/id';
import { db } from '@/db/db';

const looksLikeEmail = (s: string) => /^\S+@\S+\.\S+$/.test(s);

export function SignInPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (auth.status === 'loading') return <BouncingCellLoader />;
  if (auth.status === 'signedIn') return <Navigate to="/" replace />;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    if (!looksLikeEmail(address)) return setProblem(t.auth.invalidEmail);
    setBusy(true);
    setProblem(null);
    const error = await auth.signInWithEmail(address);
    setBusy(false);
    if (error) setProblem(t.auth.sendFailed);
    else setSentTo(address);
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

        {!auth.configured ? (
          <p className="rounded-2xl bg-sunshine/40 px-4 py-2">{t.auth.notConfigured}</p>
        ) : sentTo ? (
          <div className="grid gap-3" role="status">
            <h2 className="font-heading text-2xl">{t.auth.sentTitle}</h2>
            <p>{t.auth.sentBody(sentTo)}</p>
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
