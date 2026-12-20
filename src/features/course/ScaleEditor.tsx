import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { inputClass } from '@/components/ui/Field';
import { NumberInput } from '@/components/ui/NumberInput';
import { t } from '@/copy/id';
import type { GradeBand, GradeScale } from '@/db/types';
import { cloneScale, detectPreset, PRESETS, toLetter, validateScale } from '@/lib/grading';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/numbers';

/**
 * Edits a grade scale. For a course only the cut-offs and rounding change; with `full` (the
 * default scale in settings) letters and points can change too, and bands can be added or removed.
 */
export function ScaleEditor({
  scale,
  full = false,
  onSave,
  onApplyAll,
  onDone,
}: {
  scale: GradeScale;
  full?: boolean;
  onSave: (scale: GradeScale) => void | Promise<void>;
  /** Course editor only: copy this scale to every course of the semester. */
  onApplyAll?: (scale: GradeScale) => void | Promise<void>;
  onDone?: () => void;
}) {
  const [draft, setDraft] = useState(() => cloneScale(scale));
  const [test, setTest] = useState<number | null>(79.6);
  const problems = validateScale(draft);
  const last = draft.bands.length - 1;

  const setBand = (i: number, change: Partial<GradeBand>) =>
    setDraft((d) => ({ ...d, bands: d.bands.map((b, k) => (k === i ? { ...b, ...change } : b)) }));
  const addBand = () =>
    setDraft((d) => {
      const bands = [...d.bands];
      const above = bands[bands.length - 2]?.min ?? 100;
      bands.splice(bands.length - 1, 0, {
        letter: t.scale.newLetter,
        min: Math.max(1, Math.round(above / 2)),
        points: 0.5,
      });
      return { ...d, bands };
    });
  const removeBand = (i: number) =>
    setDraft((d) => {
      const bands = d.bands.filter((_, k) => k !== i);
      const end = bands.length - 1;
      return { ...d, bands: bands.map((b, k) => (k === end ? { ...b, min: 0 } : b)) };
    });

  const run = (action: (s: GradeScale) => void | Promise<void>) => async () => {
    await action({ ...draft, presetId: detectPreset(draft) });
    onDone?.();
  };

  const cols = full ? 'grid-cols-[4rem_1fr_1fr_2.75rem]' : 'grid-cols-[4rem_1fr_4rem]';
  return (
    <div className="grid gap-4">
      {full && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-heading text-sm font-medium">{t.scale.presets}</span>
          {Object.keys(PRESETS).map((id) => (
            <Button
              key={id}
              size="sm"
              variant="secondary"
              onClick={() => setDraft(cloneScale(PRESETS[id]!))}
            >
              {id.toUpperCase()}
            </Button>
          ))}
        </div>
      )}

      <div className="grid gap-2">
        <div className={cx('grid items-center gap-2 text-sm text-muted', cols)}>
          <span>{t.scale.letter}</span>
          <span className="text-right">{t.scale.min}</span>
          <span className={full ? 'text-right' : 'text-right'}>{t.scale.points}</span>
          {full && <span />}
        </div>
        {draft.bands.map((b, i) => (
          <div key={i} className={cx('grid items-center gap-2', cols)}>
            {full ? (
              <input
                aria-label={t.scale.letterLabel(i + 1)}
                value={b.letter}
                onChange={(e) => setBand(i, { letter: e.target.value })}
                className={cx(inputClass, 'px-2 py-1.5 text-center font-heading')}
              />
            ) : (
              <span className="font-heading text-lg">{b.letter}</span>
            )}
            {i === last ? (
              <span className="pr-3 text-right font-bold tabular-nums">0</span>
            ) : (
              <NumberInput
                aria-label={t.scale.minLabel(b.letter)}
                value={b.min}
                onCommit={(v) => setBand(i, { min: v ?? b.min })}
                live
                min={0}
                max={100}
                allowEmpty={false}
              />
            )}
            {full ? (
              <NumberInput
                aria-label={t.scale.pointsLabel(b.letter)}
                value={b.points}
                onCommit={(v) => setBand(i, { points: v ?? b.points })}
                live
                min={0}
                max={10}
                allowEmpty={false}
              />
            ) : (
              <span className="text-right tabular-nums">{formatNumber(b.points)}</span>
            )}
            {full && (
              <button
                type="button"
                aria-label={t.scale.removeBand(b.letter)}
                disabled={draft.bands.length <= 1}
                onClick={() => removeBand(i)}
                className="grid size-11 place-items-center rounded-full hover:bg-coral/30 disabled:opacity-30"
              >
                <Trash2 className="size-5" aria-hidden />
              </button>
            )}
          </div>
        ))}
        {full && (
          <Button size="sm" variant="secondary" className="justify-self-start" onClick={addBand}>
            <Plus className="size-4" aria-hidden />
            {t.scale.addBand}
          </Button>
        )}
      </div>

      <label className="grid gap-1.5">
        <span className="font-heading text-sm font-medium">{t.scale.rounding}</span>
        <select
          value={draft.rounding}
          onChange={(e) =>
            setDraft((d) => ({ ...d, rounding: e.target.value as GradeScale['rounding'] }))
          }
          className={inputClass}
        >
          {(Object.keys(t.scale.roundings) as GradeScale['rounding'][]).map((r) => (
            <option key={r} value={r}>
              {t.scale.roundings[r]}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <label className="grid gap-1.5">
          <span className="font-heading text-sm font-medium">{t.scale.preview}</span>
          <NumberInput
            aria-label={t.scale.preview}
            value={test}
            onCommit={setTest}
            live
            min={0}
            max={100}
            allowEmpty={false}
            className="w-32"
          />
        </label>
        {test !== null && problems.length === 0 && (
          <p className="font-heading text-xl">
            {t.scale.previewResult(formatNumber(test), toLetter(test, draft))}
          </p>
        )}
      </div>

      {problems.length > 0 && (
        <ul role="status" className="grid gap-1">
          {problems.map((p) => (
            <li key={p} className="rounded-xl bg-sunshine/40 px-3 py-1 text-sm">
              {t.scale.problems[p]}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-3">
        <Button disabled={problems.length > 0} onClick={run(onSave)}>
          {t.common.save}
        </Button>
        {onApplyAll && (
          <Button variant="secondary" disabled={problems.length > 0} onClick={run(onApplyAll)}>
            {t.scale.applyAll}
          </Button>
        )}
      </div>
    </div>
  );
}
