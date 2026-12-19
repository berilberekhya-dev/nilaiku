import { LiveSelly } from '@/components/mascot/LiveSelly';
import { t } from '@/copy/id';
import { ceilScore, type CourseSummary, type Insight, type Suggestions } from '@/lib/grading';
import { formatNumber } from '@/lib/numbers';

const insightText = (i: Insight): string => {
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

/** "Saran Selly": the realistic grade, the try-hard challenge and up to two hints. */
export function SuggestionCard({
  summary,
  suggestions,
}: {
  summary: CourseSummary;
  suggestions: Suggestions;
}) {
  const row = (letter: string | undefined) => suggestions.tiers.find((r) => r.letter === letter);
  const rec = row(suggestions.recommended ?? undefined);
  const challenge = suggestions.challenge;
  const challengeRow = row(challenge?.letter);

  const lines: string[] = [];
  if (summary.status === 'empty') lines.push(t.summary.empty);
  else if (summary.status === 'complete') {
    lines.push(t.summary.complete(formatNumber(summary.projected), summary.projectedLetter));
  } else {
    if (rec) lines.push(t.summary.recommended(rec.letter, t.summary.tierShort[rec.tier]));
    if (challenge && challengeRow?.r != null) {
      lines.push(
        t.summary.challenge(
          challenge.letter,
          t.summary.tierShort[challenge.tier],
          ceilScore(challengeRow.r),
        ),
      );
    }
    lines.push(...suggestions.insights.slice(0, 2).map(insightText));
  }

  return (
    <div className="flex items-start gap-3 rounded-card border-2 border-line bg-sky/30 p-4">
      <LiveSelly size={56} className="shrink-0" />
      <div className="grid gap-1.5">
        <h3 className="font-heading text-lg">{t.summary.suggestionTitle}</h3>
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  );
}
