import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { t } from '@/copy/id';

type MatterModule = typeof import('matter-js');

const COLORS = ['#5ED6B0', '#6EC1FF', '#FFD166', '#FF7A85', '#A38BFF', '#FF9BD2'];
const MAX_CELLS = 70;

/** Real bouncy physics (matter-js, loaded only here): tap the dish to drop cells, shake to stir. */
export function PetriPhysics() {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<{ drop: (x?: number) => void; shake: () => void } | null>(null);

  useEffect(() => {
    const host = box.current;
    if (!host) return;
    let stop = () => {};
    let cancelled = false;
    void import('matter-js').then((Matter: MatterModule) => {
      if (cancelled) return;
      const { Engine, Render, Runner, Bodies, Composite, Body } = Matter;
      const width = host.clientWidth;
      const height = host.clientHeight;
      const engine = Engine.create();
      const render = Render.create({
        element: host,
        engine,
        options: { width, height, wireframes: false, background: 'transparent' },
      });
      const wall = { isStatic: true, render: { fillStyle: '#2B2140' } };
      Composite.add(engine.world, [
        Bodies.rectangle(width / 2, height + 25, width, 50, wall),
        Bodies.rectangle(-25, height / 2, 50, height * 2, wall),
        Bodies.rectangle(width + 25, height / 2, 50, height * 2, wall),
      ]);
      const cells: Matter.Body[] = [];
      api.current = {
        drop: (x = width / 2) => {
          const r = 14 + Math.random() * 14;
          const cell = Bodies.circle(x, 30, r, {
            restitution: 0.7,
            friction: 0.05,
            render: {
              fillStyle: COLORS[Math.floor(Math.random() * COLORS.length)],
              strokeStyle: '#2B2140',
              lineWidth: 3,
            },
          });
          cells.push(cell);
          Composite.add(engine.world, cell);
          if (cells.length > MAX_CELLS) Composite.remove(engine.world, cells.shift()!);
        },
        shake: () =>
          cells.forEach((c) =>
            Body.setVelocity(c, { x: (Math.random() - 0.5) * 16, y: -6 - Math.random() * 8 }),
          ),
      };
      const runner = Runner.create();
      Render.run(render);
      Runner.run(runner, engine);
      stop = () => {
        Render.stop(render);
        Runner.stop(runner);
        Composite.clear(engine.world, false);
        Engine.clear(engine);
        render.canvas.remove();
      };
    });
    return () => {
      cancelled = true;
      api.current = null;
      stop();
    };
  }, []);

  return (
    <div className="grid gap-3">
      <p className="text-muted">{t.play.petri.hint}</p>
      <div
        ref={box}
        onPointerDown={(e) =>
          api.current?.drop(e.clientX - e.currentTarget.getBoundingClientRect().left)
        }
        role="img"
        aria-label={t.play.toys.petri.name}
        className="relative mx-auto h-96 w-full max-w-lg touch-none overflow-hidden rounded-b-[3rem] rounded-t-xl border-2 border-line bg-mint/20"
      />
      <div className="flex justify-center gap-3">
        <Button onClick={() => api.current?.drop()}>{t.play.petri.drop}</Button>
        <Button variant="secondary" onClick={() => api.current?.shake()}>
          {t.play.petri.shake}
        </Button>
      </div>
    </div>
  );
}
