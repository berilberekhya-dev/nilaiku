import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { t } from '@/copy/id';
import { useReduceMotion } from '@/lib/useReduceMotion';

// grow for 4 s, hold for 4 s, shrink for 6 s
const PHASES = [
  { key: 'inhale', seconds: 4, scale: 1.6 },
  { key: 'hold', seconds: 4, scale: 1.6 },
  { key: 'exhale', seconds: 6, scale: 1 },
] as const;

export function BreathingBlob() {
  const reduce = useReduceMotion();
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(
      () => setPhase((p) => (p + 1) % PHASES.length),
      PHASES[phase]!.seconds * 1000,
    );
    return () => clearTimeout(timer);
  }, [running, phase]);

  const current = PHASES[phase]!;
  const big = running && current.scale > 1;
  return (
    <div className="grid justify-items-center gap-6 py-4">
      <div className="grid size-72 place-items-center">
        <div
          aria-hidden
          className="size-40 rounded-full border-2 border-line bg-mint"
          style={{
            transform: `scale(${big ? current.scale : 1})`,
            transition: reduce
              ? 'none'
              : `transform ${running ? current.seconds : 0.4}s ease-in-out`,
          }}
        />
      </div>
      <p aria-live="polite" className="h-8 font-heading text-2xl">
        {running ? t.play.breathe[current.key] : ''}
      </p>
      <Button
        onClick={() => {
          setPhase(0);
          setRunning((r) => !r);
        }}
      >
        {running ? t.play.breathe.stop : t.play.breathe.start}
      </Button>
    </div>
  );
}
