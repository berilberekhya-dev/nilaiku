import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import { useEffect } from 'react';
import { formatNumber } from '@/lib/numbers';
import { useReduceMotion } from '@/lib/useReduceMotion';

/** A number that counts from its old value to the new one in 0.6 s (instantly when motion is reduced). */
export function CountUp({
  value,
  format = formatNumber,
  className,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const reduce = useReduceMotion();
  const shown = useMotionValue(value);
  const text = useTransform(shown, format);
  useEffect(() => {
    if (reduce) {
      shown.set(value);
      return;
    }
    const controls = animate(shown, value, { duration: 0.6, ease: 'easeOut' });
    return () => controls.stop();
  }, [value, reduce, shown]);
  return <motion.span className={className}>{text}</motion.span>;
}
