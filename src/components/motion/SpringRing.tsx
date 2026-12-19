import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { tone, type ColorKey } from '@/lib/colors';

const clamp = (v: number) => Math.min(100, Math.max(0, v));

/**
 * A ring that fills with a spring. The main ring shows `value`, a thin inner ring `innerValue`
 * and a faint outer ring `ghostValue`; `dashed` adds a dotted outline to mark a simulation.
 */
export function SpringRing({
  value,
  innerValue,
  ghostValue,
  color,
  size = 220,
  dashed = false,
  children,
}: {
  value: number;
  innerValue?: number;
  ghostValue?: number;
  color: ColorKey;
  size?: number;
  dashed?: boolean;
  children?: ReactNode;
}) {
  const reduce = useReducedMotion();
  const spring = reduce
    ? { duration: 0 }
    : ({ type: 'spring', stiffness: 120, damping: 14 } as const);

  const arc = (r: number, width: number, v: number, stroke: string, opacity = 1) => {
    const c = 2 * Math.PI * r;
    return (
      <motion.circle
        cx={110}
        cy={110}
        r={r}
        fill="none"
        stroke={stroke}
        strokeWidth={width}
        strokeLinecap="round"
        strokeDasharray={c}
        transform="rotate(-90 110 110)"
        initial={false}
        animate={{ strokeDashoffset: c * (1 - clamp(v) / 100), opacity: v > 0 ? opacity : 0 }}
        transition={spring}
      />
    );
  };

  return (
    <div className="relative" style={{ ...tone(color), width: size, height: size }}>
      <svg viewBox="0 0 220 220" className="size-full" aria-hidden>
        <circle
          cx={110}
          cy={110}
          r={96}
          fill="none"
          stroke="var(--c)"
          strokeWidth={10}
          opacity={0.12}
        />
        {ghostValue !== undefined && arc(96, 10, ghostValue, 'var(--c)', 0.4)}
        <circle
          cx={110}
          cy={110}
          r={78}
          fill="none"
          stroke="var(--color-line)"
          strokeWidth={18}
          opacity={0.08}
        />
        {arc(78, 18, value, 'var(--c)')}
        {innerValue !== undefined && arc(60, 6, innerValue, 'var(--color-line)', 0.75)}
        {dashed && (
          <circle
            cx={110}
            cy={110}
            r={107}
            fill="none"
            stroke="var(--color-line)"
            strokeWidth={2.5}
            strokeDasharray="2 8"
            strokeLinecap="round"
          />
        )}
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}
