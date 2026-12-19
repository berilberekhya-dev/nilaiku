import { Pencil } from 'lucide-react';
import { useNavigate } from 'react-router';
import { NumberInput } from '@/components/ui/NumberInput';
import { Slider } from '@/components/ui/Slider';
import { t } from '@/copy/id';
import { setScore, updateItem } from '@/db/repo';
import { offerBreak } from '@/features/play/offer';
import type { Component, GradeScale, Item } from '@/db/types';
import { isLowScore } from '@/lib/playful';
import { cx } from '@/lib/cx';
import { formatDay } from '@/lib/dates';
import { formatNumber } from '@/lib/numbers';
import { EditItemDialog } from './EditItemDialog';

/** What the summary column adds to an open item: the needed score, or a simulation slider. */
export interface ItemHint {
  pill?: { text: string; safe: boolean };
  plan?: { value: number; onChange: (v: number) => void };
}

export function ItemRow({
  item,
  component,
  weight,
  hint,
  scale,
}: {
  item: Item;
  component: Component;
  /** Effective weight, percent of the whole course. */
  weight: number;
  hint?: ItemHint;
  scale: GradeScale;
}) {
  const navigate = useNavigate();
  const graded = item.score !== null;
  return (
    <li className="grid gap-2 rounded-2xl border-2 border-line/25 p-3 sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="flex min-w-0 items-center gap-3">
        <span
          role="img"
          aria-label={graded ? t.grades.graded : t.grades.notGraded}
          className={cx(
            'size-3.5 shrink-0 rounded-full border-2 border-line',
            graded ? 'bg-mint' : 'bg-card',
          )}
        />
        <div className="min-w-0">
          <p className="truncate font-bold">{item.name}</p>
          <p className="text-sm text-muted">
            {t.grades.itemWeight(formatNumber(weight))}
            {item.dueDate && ` · ${formatDay(item.dueDate)}`}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {hint?.pill && !hint.plan && (
          <span
            className={cx(
              'inline-flex rounded-full border-2 border-dashed border-line px-3 py-1 text-sm font-bold',
              hint.pill.safe ? 'bg-mint/40' : 'bg-sunshine/30',
            )}
          >
            {hint.pill.text}
          </span>
        )}
        {component.itemWeighting === 'custom' && (
          <NumberInput
            aria-label={t.grades.itemCustomWeight(item.name)}
            value={item.customWeight ?? null}
            onCommit={(v) => updateItem(item.id, { customWeight: v ?? undefined })}
            min={0}
            max={100}
            suffix="%"
            className="w-24"
          />
        )}
        {hint?.plan ? (
          <div className="flex w-56 items-center gap-3">
            <Slider
              value={hint.plan.value}
              onChange={hint.plan.onChange}
              max={item.maxScore}
              label={t.summary.plannedLabel(item.name)}
            />
            <span className="w-24 text-sm font-bold tabular-nums">
              {t.summary.planned(formatNumber(hint.plan.value))}
            </span>
          </div>
        ) : (
          <NumberInput
            aria-label={t.grades.itemScore(item.name)}
            value={item.score}
            onCommit={(v) => {
              void setScore(item.id, v);
              // a low score gets a hug and a gentle offer, never a push
              if (v !== null && isLowScore((100 * v) / item.maxScore, scale)) offerBreak(navigate);
            }}
            min={0}
            max={item.maxScore}
            suffix={t.grades.itemMax(formatNumber(item.maxScore))}
            className="w-36"
          />
        )}
        <EditItemDialog item={item}>
          <button
            type="button"
            aria-label={t.grades.editItem(item.name)}
            className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-grape/25"
          >
            <Pencil className="size-5" aria-hidden />
          </button>
        </EditItemDialog>
      </div>
    </li>
  );
}
