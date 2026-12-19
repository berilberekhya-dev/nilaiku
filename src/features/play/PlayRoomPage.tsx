import { format, startOfWeek } from 'date-fns';
import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from 'react';
import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { EncouragementCard } from '@/components/decor/EncouragementButton';
import { Card } from '@/components/ui/Card';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { t } from '@/copy/id';
import { useUi } from '@/store/ui';
import { BreathingBlob } from './BreathingBlob';
import { BubbleWrap } from './BubbleWrap';
import { DnaDoodle } from './DnaDoodle';

// matter-js is only fetched when the petri dish is opened, never with the main bundle
const PetriPhysics = lazy(() =>
  import('./PetriPhysics').then((m) => ({ default: m.PetriPhysics })),
);

type ToyId = keyof typeof t.play.toys;

const TOYS: { id: ToyId; emoji: string; Toy: ComponentType }[] = [
  { id: 'bubble', emoji: '🫧', Toy: BubbleWrap },
  { id: 'petri', emoji: '🧫', Toy: PetriPhysics },
  { id: 'breath', emoji: '🌬️', Toy: BreathingBlob },
  { id: 'dna', emoji: '🧬', Toy: DnaDoodle },
  { id: 'card', emoji: '💌', Toy: EncouragementCard },
];

/** Counts the minutes a toy stays open and adds them to this week's relaxing time. */
function useRelaxTimer(active: boolean) {
  const add = useUi((s) => s.addRelaxMinutes);
  const since = useRef(0);
  useEffect(() => {
    if (!active) return;
    since.current = Date.now();
    return () => {
      const minutes = Math.floor((Date.now() - since.current) / 60000);
      if (minutes > 0) add(format(new Date(), 'yyyy-MM-dd'), minutes);
    };
  }, [active, add]);
}

export function PlayRoomPage() {
  const [open, setOpen] = useState<ToyId | null>(null);
  const popped = useUi((s) => s.bubblesPopped);
  const relax = useUi((s) => s.relaxMinutes);
  const sound = useUi((s) => s.sound);
  const setSound = useUi((s) => s.setSound);
  useRelaxTimer(open !== null);

  const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');
  const minutes = Object.entries(relax)
    .filter(([day]) => day >= weekStart)
    .reduce((sum, [, m]) => sum + m, 0);
  const toy = TOYS.find((x) => x.id === open);

  return (
    <section className="grid gap-6">
      <h1 className="font-heading text-3xl">{t.pages.play}</h1>

      <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
        <p className="font-heading text-lg">{t.play.stats.popped(popped)}</p>
        <p className="font-heading text-lg">{t.play.stats.minutes(minutes)}</p>
        <label className="ml-auto flex items-center gap-2 font-heading">
          <input
            type="checkbox"
            checked={sound}
            onChange={(e) => setSound(e.target.checked)}
            className="size-5 accent-grape"
          />
          {t.play.sound}
        </label>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TOYS.map(({ id, emoji }) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => setOpen(id)}
              aria-label={t.play.open(t.play.toys[id].name)}
              className="sticker grid h-full w-full justify-items-start gap-1 rounded-card bg-card p-5 text-left transition-transform hover:-translate-y-0.5"
            >
              <span className="grid size-12 place-items-center text-4xl leading-none" aria-hidden>
                {emoji}
              </span>
              <span className="font-heading text-xl">{t.play.toys[id].name}</span>
              <span className="text-muted">{t.play.toys[id].body}</span>
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent title={toy ? t.play.toys[toy.id].name : t.play.title} full>
          <Card className="mx-auto max-w-2xl border-0 p-0 shadow-none">
            <Suspense fallback={<BouncingCellLoader />}>{toy && <toy.Toy />}</Suspense>
          </Card>
        </DialogContent>
      </Dialog>
    </section>
  );
}
