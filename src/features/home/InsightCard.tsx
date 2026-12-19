import { Lightbulb } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { t } from '@/copy/id';
import { insightText } from '@/features/course/insightText';
import type { DayInsight } from '@/lib/dayInsight';
import { formatNumber } from '@/lib/numbers';

const when = (days: number): string => {
  const w = t.home.insightWhen;
  if (days === 0) return w.today;
  if (days === 1) return w.tomorrow;
  return days < 14 ? w.days(days) : w.weeks(Math.floor(days / 7));
};

/** One line of advice for today: the closest exam with the score it needs, or a hint. */
export function InsightCard({ insight }: { insight: DayInsight }) {
  const line =
    insight.kind === 'hint'
      ? insightText(insight.insight)
      : t.home.insightDue(
          insight.itemName,
          insight.courseName,
          when(insight.days),
          insight.max === 100
            ? formatNumber(insight.score)
            : `${formatNumber(insight.score)} dari ${formatNumber(insight.max)}`,
          insight.letter,
        );
  return (
    <Card
      className="flex items-start gap-3 bg-sky/30"
      role="region"
      aria-label={t.home.insightTitle}
    >
      <Lightbulb className="mt-0.5 size-6 shrink-0" aria-hidden />
      <div className="grid gap-1">
        <h2 className="font-heading text-lg">{t.home.insightTitle}</h2>
        <p>{line}</p>
      </div>
    </Card>
  );
}
