import { t } from '@/copy/id';
import type { Insight } from '@/lib/grading';
import { formatNumber } from '@/lib/numbers';

/** One engine hint as a sentence. */
export const insightText = (i: Insight): string => {
  if (i.kind === 'item-needed') {
    const score = formatNumber(i.score);
    return t.summary.insightItem(
      i.letter,
      i.itemName,
      i.max === 100 ? score : `${score} dari ${formatNumber(i.max)}`,
    );
  }
  if (i.kind === 'steady') return t.summary.insightSteady(i.componentName, i.decade);
  return t.summary.insightExams(
    i.names.join(` ${t.summary.and} `),
    formatNumber(Math.round(i.percent)),
  );
};
