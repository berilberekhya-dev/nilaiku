import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { t } from '@/copy/id';

/** Shown once after the first sign-in on a device that holds guest data. */
export function GuestUpgradeDialog({
  open,
  onChoose,
}: {
  open: boolean;
  onChoose: (keepData: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onChoose(false)}>
      <DialogContent title={t.auth.upgradeTitle} description={t.auth.upgradeBody}>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => onChoose(true)}>{t.auth.upgradeYes}</Button>
          <Button variant="secondary" onClick={() => onChoose(false)}>
            {t.auth.upgradeNo}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
