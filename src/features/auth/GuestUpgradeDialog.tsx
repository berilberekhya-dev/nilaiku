import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { t } from '@/copy/id';

/** The two answers; throwing data away needs a second, clear yes. Unmounts (and resets) when closed. */
function Choice({ onKeep, onDiscard }: { onKeep: () => void; onDiscard: () => void }) {
  const [sure, setSure] = useState(false);
  if (sure) {
    return (
      <div className="grid gap-3">
        <p>{t.auth.upgradeSure}</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="danger" onClick={onDiscard}>
            {t.auth.upgradeDiscard}
          </Button>
          <Button variant="ghost" onClick={() => setSure(false)}>
            {t.common.back}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-3">
      <Button onClick={onKeep}>{t.auth.upgradeYes}</Button>
      <Button variant="secondary" onClick={() => setSure(true)}>
        {t.auth.upgradeNo}
      </Button>
    </div>
  );
}

/**
 * Asked after sign-in on a device that holds data she entered without an account. Closing the
 * question (Escape, outside click, the X) only means "later": nothing is deleted, and it asks
 * again next time.
 */
export function GuestUpgradeDialog({
  open,
  onKeep,
  onDiscard,
  onLater,
}: {
  open: boolean;
  onKeep: () => void;
  onDiscard: () => void;
  onLater: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onLater()}>
      <DialogContent title={t.auth.upgradeTitle} description={t.auth.upgradeBody}>
        <Choice onKeep={onKeep} onDiscard={onDiscard} />
      </DialogContent>
    </Dialog>
  );
}
