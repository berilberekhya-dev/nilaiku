import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { t } from '@/copy/id';
import { useUi } from '@/store/ui';
import { QuickAddBar } from './QuickAddBar';

/** Opened by the center + button of the phone tab bar. */
export function QuickAddDialog() {
  const open = useUi((s) => s.quickAddOpen);
  const setOpen = useUi((s) => s.setQuickAddOpen);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent title={t.tasks.quickAdd}>
        <QuickAddBar onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
