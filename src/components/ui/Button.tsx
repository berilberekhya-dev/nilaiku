import { motion, type HTMLMotionProps } from 'motion/react';
import type { ButtonHTMLAttributes } from 'react';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { buttonClass, type Size, type Variant } from './buttonClass';

/** Presses to 0.94, grows to 1.04 on hover, and the main action gives a tiny wiggle. */
export function Button({
  variant,
  size,
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  const reduce = useReduceMotion();
  const main = variant === undefined || variant === 'primary';
  return (
    <motion.button
      type={type}
      className={buttonClass(variant, size, className)}
      whileTap={reduce ? undefined : { scale: 0.94 }}
      whileHover={reduce ? undefined : { scale: 1.04, rotate: main ? [0, -1.5, 1.5, 0] : 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      {...(props as HTMLMotionProps<'button'>)}
    />
  );
}
