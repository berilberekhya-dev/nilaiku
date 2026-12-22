import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonClass';
import { Card } from '@/components/ui/Card';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Field, inputClass } from '@/components/ui/Field';
import { useAuth } from '@/auth/useAuth';
import { t } from '@/copy/id';
import { db } from '@/db/db';
import { useSyncStatus } from '@/sync/useSyncStatus';

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

export function AccountSettings() {
  const auth = useAuth();
  const { pending, lastSyncedAt } = useSyncStatus();
  const unreadable = useLiveQuery(
    async () => ((await db.meta.get('unreadableRows'))?.value as number | undefined) ?? 0,
    [],
    0,
  );
  const [dialog, setDialog] = useState<'out' | 'delete' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [typed, setTyped] = useState('');

  const close = () => {
    setDialog(null);
    setMessage(null);
    setTyped('');
  };
  const signOut = async () => {
    if (await auth.signOut()) setMessage(t.account.signOutFailed);
  };
  const syncThenSignOut = async () => {
    await auth.syncNow();
    if ((await db.outbox.count()) === 0) await signOut();
    else setMessage(t.account.stillPending);
  };
  const remove = async () => {
    const error = await auth.deleteAccount();
    if (error) setMessage(t.account.deleteFailed);
  };

  return (
    <section aria-label={t.account.heading}>
      <Card className="grid gap-4">
        <h2 className="font-heading text-2xl">{t.account.heading}</h2>
        {auth.status !== 'signedIn' ? (
          <>
            <p className="text-muted">{t.account.guestNote}</p>
            {auth.configured && (
              <Link to="/masuk" className={buttonClass('primary', 'md', 'justify-self-start')}>
                {t.account.signInToSync}
              </Link>
            )}
          </>
        ) : (
          <>
            <p>{t.account.signedInAs(auth.email ?? '')}</p>
            <p className="text-sm text-muted">
              {lastSyncedAt ? t.account.lastSync(time(lastSyncedAt)) : t.account.neverSynced}
            </p>
            {unreadable > 0 && (
              <p role="status" className="rounded-2xl bg-sunshine/40 px-4 py-2 text-sm">
                {t.account.unreadable(unreadable)}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => void auth.syncNow()}>{t.account.syncNow}</Button>
              <Button variant="secondary" onClick={() => setDialog('out')}>
                {t.account.signOut}
              </Button>
              <Button variant="danger" onClick={() => setDialog('delete')}>
                {t.account.deleteAccount}
              </Button>
            </div>
          </>
        )}
        <Link to="/privasi" className="w-fit text-sm text-muted underline hover:text-fg">
          {t.privacy.title}
        </Link>
      </Card>

      <Dialog open={dialog === 'out'} onOpenChange={(o) => !o && close()}>
        <DialogContent title={t.account.signOutTitle}>
          <div className="grid gap-4">
            <p>{pending > 0 ? t.account.pendingWarning(pending) : t.account.signOutBody}</p>
            {message && <p className="rounded-xl bg-coral/30 px-3 py-1 text-sm">{message}</p>}
            <div className="flex flex-wrap gap-3">
              {pending > 0 && (
                <Button onClick={() => void syncThenSignOut()}>{t.account.syncFirst}</Button>
              )}
              <Button
                variant={pending > 0 ? 'secondary' : 'primary'}
                onClick={() => void signOut()}
              >
                {pending > 0 ? t.account.signOutAnyway : t.account.signOut}
              </Button>
              <Button variant="ghost" onClick={close}>
                {t.common.cancel}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === 'delete'} onOpenChange={(o) => !o && close()}>
        <DialogContent title={t.account.deleteTitle} description={t.account.deleteBody}>
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void remove();
            }}
          >
            <Field label={t.account.deleteConfirm} error={message ?? undefined}>
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Button type="submit" variant="danger" disabled={typed !== t.account.deleteWord}>
              {t.account.deleteAccount}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
