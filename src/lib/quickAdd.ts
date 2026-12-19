import { addDays, format } from 'date-fns';
import type { Task } from '@/db/types';

const WEEKDAYS: Record<string, number> = {
  minggu: 0,
  senin: 1,
  selasa: 2,
  rabu: 3,
  kamis: 4,
  jumat: 5,
  "jum'at": 5,
  sabtu: 6,
};

/** The next date after today that falls on `day` (0 is Sunday); a weekday that is today means next week. */
const nextWeekday = (today: Date, day: number) =>
  addDays(today, (day - today.getDay() + 7) % 7 || 7);

export interface QuickAdd {
  title: string;
  dueDate?: string;
  priority?: Task['priority'];
  tags: string[];
}

/**
 * "Laporan praktikum kimia besok !tinggi #lab" -> the title plus a deadline, a priority and tags.
 * Understands hari ini, besok, lusa, senin..minggu, !rendah/!sedang/!tinggi and #tag, anywhere in
 * the sentence. Only the first date word counts.
 */
export function parseQuickAdd(text: string, today: Date): QuickAdd {
  let rest = ` ${text} `;
  const tags: string[] = [];
  let priority: Task['priority'] | undefined;
  let dueDate: string | undefined;

  rest = rest.replace(/\s#([\p{L}\p{N}_-]+)(?=\s)/gu, (_, tag: string) => {
    tags.push(tag.toLowerCase());
    return ' ';
  });
  rest = rest.replace(/\s!(rendah|sedang|tinggi)(?=\s)/giu, (_, p: string) => {
    priority ??= p.toLowerCase() as Task['priority'];
    return ' ';
  });
  rest = rest.replace(
    /\s(hari ini|besok|lusa|senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu)(?=\s)/iu,
    (_, word: string) => {
      const w = word.toLowerCase();
      const date =
        w === 'hari ini'
          ? today
          : w === 'besok'
            ? addDays(today, 1)
            : w === 'lusa'
              ? addDays(today, 2)
              : nextWeekday(today, WEEKDAYS[w]!);
      dueDate = format(date, 'yyyy-MM-dd');
      return ' ';
    },
  );
  return { title: rest.trim().replace(/\s+/g, ' '), dueDate, priority, tags };
}
