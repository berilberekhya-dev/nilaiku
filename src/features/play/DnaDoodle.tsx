import { useEffect, useRef } from 'react';
import { t } from '@/copy/id';

interface Dot {
  x: number;
  y: number;
  nx: number;
  ny: number;
  at: number;
}

const LIFE_MS = 1600;

/** Drag across the canvas to draw a glowing DNA helix that fades away. */
export function DnaDoodle() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dots = useRef<Dot[]>([]);
  const pressed = useRef(false);

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    const ratio = window.devicePixelRatio || 1;
    el.width = el.clientWidth * ratio;
    el.height = el.clientHeight * ratio;
    ctx.scale(ratio, ratio);
    let frame = 0;
    const draw = (now: number) => {
      ctx.clearRect(0, 0, el.clientWidth, el.clientHeight);
      dots.current = dots.current.filter((d) => now - d.at < LIFE_MS);
      dots.current.forEach((d, i) => {
        const life = 1 - (now - d.at) / LIFE_MS;
        const wave = Math.sin(i * 0.45) * 18;
        const a = { x: d.x + d.nx * wave, y: d.y + d.ny * wave };
        const b = { x: d.x - d.nx * wave, y: d.y - d.ny * wave };
        ctx.globalAlpha = life;
        if (i % 3 === 0) {
          ctx.strokeStyle = '#A38BFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        for (const [p, color] of [
          [a, '#5ED6B0'],
          [b, '#FF9BD2'],
        ] as const) {
          ctx.shadowColor = color;
          ctx.shadowBlur = 12;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  const add = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pressed.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const last = dots.current.at(-1);
    // the strands swing sideways of the direction of travel
    const dx = last ? x - last.x : 1;
    const dy = last ? y - last.y : 0;
    const d = Math.hypot(dx, dy) || 1;
    dots.current.push({ x, y, nx: -dy / d, ny: dx / d, at: performance.now() });
  };

  return (
    <div className="grid gap-3">
      <p className="text-muted">{t.play.dna.hint}</p>
      <canvas
        ref={canvas}
        aria-label={t.play.toys.dna.name}
        onPointerDown={(e) => {
          pressed.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          add(e);
        }}
        onPointerMove={add}
        onPointerUp={() => (pressed.current = false)}
        onPointerCancel={() => (pressed.current = false)}
        className="h-96 w-full touch-none rounded-card border-2 border-line bg-ink"
      />
    </div>
  );
}
