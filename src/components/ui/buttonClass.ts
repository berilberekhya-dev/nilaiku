import { cx } from '@/lib/cx';

export type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type Size = 'sm' | 'md' | 'icon';

const base =
  'inline-flex items-center justify-center gap-2 rounded-full border-2 border-line font-heading font-medium ' +
  'transition-[transform,box-shadow,background-color] duration-100 disabled:pointer-events-none disabled:opacity-50';
const sticker =
  'shadow-[4px_4px_0_0_var(--color-line)] hover:-translate-y-px active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0_0_var(--color-line)]';
const variants: Record<Variant, string> = {
  primary: `${sticker} bg-grape text-ink`,
  secondary: `${sticker} bg-card text-fg`,
  danger: `${sticker} bg-coral text-ink`,
  ghost: 'border-transparent text-fg hover:bg-grape/25',
};
const sizes: Record<Size, string> = {
  sm: 'px-4 py-1.5 text-sm',
  md: 'px-6 py-2.5 text-base',
  icon: 'size-11 shrink-0',
};

/** Class names of a button, for links that should look like one. */
export const buttonClass = (variant: Variant = 'primary', size: Size = 'md', extra?: string) =>
  cx(base, variants[variant], sizes[size], extra);
