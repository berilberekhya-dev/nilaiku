import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { t } from '@/copy/id';
import { cx } from '@/lib/cx';
import { sound } from '@/lib/sound';
import { useUi } from '@/store/ui';

const COUNT = 48;

/** A petri dish of bubbles: tap to pop (with a squish and, if sound is on, a pop). */
export function BubbleWrap() {
  const addBubbles = useUi((s) => s.addBubbles);
  const [popped, setPopped] = useState<Set<number>>(new Set());
  const pop = (i: number) => {
    sound.play('pop');
    addBubbles(1);
    setPopped((p) => new Set(p).add(i));
  };
  return (
    <div className="grid gap-4">
      <p aria-live="polite" className="font-heading text-lg">
        {t.play.bubble.count(popped.size)}
      </p>
      <div className="mx-auto grid w-full max-w-md grid-cols-6 gap-2 rounded-full border-2 border-line bg-sky/20 p-6">
        {Array.from({ length: COUNT }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-label={t.play.bubble.pop}
            disabled={popped.has(i)}
            onClick={() => pop(i)}
            className={cx(
              'aspect-square rounded-full border-2 border-line transition-transform duration-100',
              popped.has(i)
                ? 'scale-75 bg-card/40'
                : 'bg-bubblegum shadow-[inset_-3px_-3px_0_rgba(43,33,64,0.18)] active:scale-90',
            )}
          />
        ))}
      </div>
      <Button className="justify-self-center" onClick={() => setPopped(new Set())}>
        {t.play.bubble.refill}
      </Button>
    </div>
  );
}
