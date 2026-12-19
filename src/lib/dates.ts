import { format, parseISO } from 'date-fns';
import { id as idLocale } from 'date-fns/locale/id';

export type DayPart = 'pagi' | 'siang' | 'sore' | 'malam';

/** Part of the day for "Selamat pagi". */
export function greeting(now: Date): DayPart {
  const h = now.getHours();
  if (h >= 4 && h < 11) return 'pagi';
  if (h >= 11 && h < 15) return 'siang';
  if (h >= 15 && h < 18) return 'sore';
  return 'malam';
}

/** "2026-10-20" -> "Sel, 20 Okt" */
export const formatDay = (iso: string): string =>
  format(parseISO(iso), 'EEE, d MMM', { locale: idLocale });
