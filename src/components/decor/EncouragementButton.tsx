import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/Dialog';
import { cx } from '@/lib/cx';
import { pickEncouragement } from '@/lib/encouragements';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { t } from '@/copy/id';

/** A card that flips over to show a kind message. Used by the sparkle button and Ruang Santai. */
export function EncouragementCard() {
  const reduce = useReduceMotion();
  const [flipped, setFlipped] = useState(false);
  const [line, setLine] = useState(() => pickEncouragement());
  const flip = () => {
    if (flipped) setLine(pickEncouragement());
    setFlipped((f) => !f);
  };
  return (
    <button
      type="button"
      onClick={flip}
      aria-label={flipped ? line : t.play.cardClosed}
      className="[perspective:900px] block h-44 w-full text-left"
    >
      <span
        className={cx(
          'relative block size-full [transform-style:preserve-3d]',
          !reduce && 'transition-transform duration-500',
          flipped && '[transform:rotateY(180deg)]',
        )}
      >
        <span className="sticker absolute inset-0 grid place-items-center rounded-card bg-grape p-4 text-center font-heading text-xl text-ink [backface-visibility:hidden]">
          {t.play.cardClosed}
        </span>
        <span className="sticker absolute inset-0 grid place-items-center rounded-card bg-sunshine p-5 text-center font-heading text-2xl text-ink [backface-visibility:hidden] [transform:rotateY(180deg)]">
          {line}
        </span>
      </span>
    </button>
  );
}

/** The sparkle icon in the header: "Pesan semangat", available anywhere. */
export function EncouragementButton() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={t.play.encourage}
          className="sticker grid size-11 place-items-center rounded-full bg-sunshine text-ink"
        >
          <Sparkles className="size-6" aria-hidden />
        </button>
      </DialogTrigger>
      <DialogContent title={t.play.encourage}>{open && <EncouragementCard />}</DialogContent>
    </Dialog>
  );
}
