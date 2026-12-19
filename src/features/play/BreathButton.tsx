import { Wind } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { t } from '@/copy/id';
import { BreathingBlob } from './BreathingBlob';

/** A calm minute on the grade page: opens the breathing toy in a small dialog. */
export function BreathButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <Wind className="size-5" aria-hidden />
        {t.play.toys.breath.name}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={t.play.toys.breath.name}>
          <BreathingBlob />
        </DialogContent>
      </Dialog>
    </>
  );
}
