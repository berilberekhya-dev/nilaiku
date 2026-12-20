import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/Dialog';
import { NumberInput } from '@/components/ui/NumberInput';
import { t } from '@/copy/id';
import { addItems } from '@/db/repo';

/** "Isi cepat": create N numbered items in one go. */
export function BulkAddDialog({
  componentId,
  children,
}: {
  componentId: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState<number | null>(4);

  const create = async () => {
    if (!count) return;
    await addItems(componentId, count);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent title={t.grades.quickFillTitle}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
          className="grid gap-4"
        >
          <label className="grid gap-1.5">
            <span className="font-heading text-sm font-medium">{t.grades.quickFillLabel}</span>
            <NumberInput
              aria-label={t.grades.quickFillLabel}
              value={count}
              onCommit={setCount}
              live
              min={1}
              max={30}
              allowEmpty={false}
            />
          </label>
          <Button type="submit" disabled={!count}>
            {t.grades.quickFillCreate}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
