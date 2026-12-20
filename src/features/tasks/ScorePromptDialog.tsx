import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { NumberInput } from '@/components/ui/NumberInput';
import { toast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';
import { db } from '@/db/db';
import { setScore } from '@/db/repo';
import { formatNumber } from '@/lib/numbers';
import { useScorePrompt } from './scorePrompt';

function Ask({ itemId, onClose }: { itemId: string; onClose: () => void }) {
  const item = useLiveQuery(() => db.items.get(itemId), [itemId]);
  const [score, setValue] = useState<number | null>(null);
  if (!item) return null;
  const save = async () => {
    if (score !== null) await setScore(item.id, score);
    onClose();
    if (score !== null) toast(t.common.saved);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="grid gap-4"
    >
      <p className="font-heading text-lg">{t.tasks.scorePrompt.body(item.name)}</p>
      <label className="grid gap-1.5">
        <span className="font-heading text-sm font-medium">{t.tasks.scorePrompt.label}</span>
        <NumberInput
          aria-label={t.tasks.scorePrompt.label}
          value={score}
          onCommit={setValue}
          live
          min={0}
          max={item.maxScore}
          suffix={t.grades.itemMax(formatNumber(item.maxScore))}
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <Button type="submit">{t.tasks.scorePrompt.save}</Button>
        <Button variant="ghost" onClick={onClose}>
          {t.tasks.scorePrompt.skip}
        </Button>
      </div>
    </form>
  );
}

/** Mounted once at the root: asks for the score when a linked task is finished. */
export function ScorePromptDialog() {
  const itemId = useScorePrompt((s) => s.itemId);
  const close = () => useScorePrompt.setState({ itemId: null });
  return (
    <Dialog open={itemId !== null} onOpenChange={(o) => !o && close()}>
      <DialogContent title={t.tasks.scorePrompt.title}>
        {itemId && <Ask key={itemId} itemId={itemId} onClose={close} />}
      </DialogContent>
    </Dialog>
  );
}
