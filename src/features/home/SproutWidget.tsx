import { useEffect, useRef, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { t } from '@/copy/id';
import { sproutStage } from '@/lib/playful';

const INK = 'var(--color-ink)';

/** Six drawings, one per stage: seed, sprout, stem, leaves, bud, bloom. */
function Plant({ stage }: { stage: number }) {
  const leaf = (x: number, y: number, flip = 1) => (
    <path
      d={`M${x} ${y}c${8 * flip}-10 ${18 * flip}-10 ${22 * flip}-2-6 8-14 10-${22 * flip} 2z`}
      fill="var(--color-mint)"
      stroke={INK}
      strokeWidth="2"
      strokeLinejoin="round"
    />
  );
  const height = [0, 14, 30, 44, 54, 54][stage]!;
  return (
    <svg
      viewBox="0 0 100 100"
      width={96}
      height={96}
      role="img"
      aria-label={t.tasks.home.sproutStages[stage]}
    >
      <ellipse
        cx="50"
        cy="90"
        rx="30"
        ry="7"
        fill="var(--color-sunshine)"
        stroke={INK}
        strokeWidth="2"
        opacity="0.7"
      />
      {stage === 0 ? (
        <ellipse
          cx="50"
          cy="83"
          rx="6"
          ry="4"
          fill="var(--color-coral)"
          stroke={INK}
          strokeWidth="2"
        />
      ) : (
        <path d={`M50 86V${86 - height}`} stroke={INK} strokeWidth="4" strokeLinecap="round" />
      )}
      {stage >= 1 && leaf(50, 86 - Math.max(8, height / 2), 1)}
      {stage >= 2 && leaf(50, 86 - Math.max(8, height / 2) + 8, -1)}
      {stage >= 3 && leaf(50, 86 - height + 14, 1)}
      {stage === 4 && (
        <circle
          cx="50"
          cy={86 - height - 4}
          r="7"
          fill="var(--color-bubblegum)"
          stroke={INK}
          strokeWidth="2.5"
        />
      )}
      {stage === 5 && (
        <g stroke={INK} strokeWidth="2">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse
              key={a}
              cx="50"
              cy={86 - height - 12}
              rx="6"
              ry="11"
              fill="var(--color-bubblegum)"
              transform={`rotate(${a} 50 ${86 - height - 2})`}
            />
          ))}
          <circle cx="50" cy={86 - height - 2} r="6" fill="var(--color-sunshine)" />
        </g>
      )}
    </svg>
  );
}

/** "Tanam tunas": every task finished this week waters the sprout; five waterings and it blooms. */
export function SproutWidget({ doneThisWeek }: { doneThisWeek: number }) {
  const stage = sproutStage(doneThisWeek);
  const previous = useRef(doneThisWeek);
  const [dripping, setDripping] = useState(false);
  useEffect(() => {
    const grew = doneThisWeek > previous.current;
    previous.current = doneThisWeek;
    if (!grew) return;
    const on = setTimeout(() => setDripping(true), 0);
    const off = setTimeout(() => setDripping(false), 1300);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, [doneThisWeek]);
  return (
    <section aria-label={t.tasks.home.sprout}>
      <Card className="relative flex items-center gap-4">
        <Plant stage={stage} />
        {dripping && (
          <span aria-hidden className="drip absolute left-12 top-2 text-2xl">
            💧
          </span>
        )}
        <div className="grid gap-1">
          <h2 className="font-heading text-xl">{t.tasks.home.sprout}</h2>
          <p>{t.tasks.home.sproutStages[stage]}</p>
          <p className="text-sm text-muted">{t.tasks.home.sproutHint}</p>
        </div>
      </Card>
    </section>
  );
}
