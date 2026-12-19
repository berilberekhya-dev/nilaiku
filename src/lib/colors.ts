import type { CSSProperties } from 'react';

export type CourseColor = 'mint' | 'sky' | 'sunshine' | 'coral' | 'grape' | 'bubblegum';

/** stone is only used for "belum memungkinkan". */
export type ColorKey = CourseColor | 'stone';

/** The colors a mata kuliah can be given. */
export const COLOR_KEYS: CourseColor[] = ['mint', 'sky', 'sunshine', 'coral', 'grape', 'bubblegum'];

/** Sets --c on an element so its classes can use bg-(--c), border-(--c) or text-(--c). */
export const tone = (color: ColorKey) => ({ '--c': `var(--color-${color})` }) as CSSProperties;
