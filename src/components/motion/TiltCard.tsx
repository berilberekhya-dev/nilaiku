import { useRef, type PointerEvent, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { useReduceMotion } from '@/lib/useReduceMotion';

/** Tilts a few degrees toward the mouse. Not on touch, not when motion is reduced. */
export function TiltCard({
  children,
  max = 6,
  className,
}: {
  children: ReactNode;
  max?: number;
  className?: string;
}) {
  const reduce = useReduceMotion();
  const box = useRef<HTMLDivElement>(null);
  const move = (e: PointerEvent) => {
    if (reduce || e.pointerType !== 'mouse' || !box.current) return;
    const r = box.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    box.current.style.transform = `perspective(700px) rotateX(${-y * max * 2}deg) rotateY(${x * max * 2}deg)`;
  };
  const leave = () => {
    if (box.current) box.current.style.transform = '';
  };
  return (
    <div
      ref={box}
      onPointerMove={move}
      onPointerLeave={leave}
      className={cx('h-full transition-transform duration-150', className)}
    >
      {children}
    </div>
  );
}
