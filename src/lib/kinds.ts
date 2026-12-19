import type { Component } from '@/db/types';
import type { ColorKey } from './colors';

/** Each component kind has one fixed color, so she learns them: used for chips, bars and rings. */
export const KIND_COLOR: Record<Component['kind'], ColorKey> = {
  kuis: 'mint',
  tugas: 'sky',
  uts: 'coral',
  uas: 'grape',
  praktikum: 'bubblegum',
  proyek: 'sunshine',
  kehadiran: 'sunshine',
  lainnya: 'sunshine',
};
