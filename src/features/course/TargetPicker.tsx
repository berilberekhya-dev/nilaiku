import { t } from '@/copy/id';
import { tone } from '@/lib/colors';
import { ceilScore, type TierRow } from '@/lib/grading';
import { TIER_COLOR } from '@/lib/tiers';

/** One bubble per letter, colored by how realistic it is, with the score each open item needs. */
export function TargetPicker({
  tiers,
  selected,
  onSelect,
  onClear,
}: {
  tiers: TierRow[];
  selected: string | undefined;
  onSelect: (letter: string) => void;
  onClear: () => void;
}) {
  const needText = (row: TierRow) =>
    row.tier === 'aman'
      ? t.summary.safe
      : row.tier === 'mustahil' || row.r === null
        ? t.summary.none
        : String(ceilScore(row.r));
  return (
    <fieldset className="grid gap-2">
      <legend className="font-heading text-lg">{t.summary.pickTarget}</legend>
      <div className="flex flex-wrap gap-2">
        {tiers.map((row) => (
          <label key={row.letter} className="relative" style={tone(TIER_COLOR[row.tier])}>
            <input
              type="radio"
              name="target"
              checked={selected === row.letter}
              onChange={() => onSelect(row.letter)}
              className="peer sr-only"
            />
            <span className="grid w-[4.25rem] justify-items-center gap-0.5 rounded-2xl border-2 border-line bg-(--c) py-2 text-ink transition-transform peer-checked:-translate-y-0.5 peer-checked:shadow-[3px_3px_0_0_var(--color-line)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-line">
              <span className="font-heading text-xl leading-none">{row.letter}</span>
              <span className="text-xs font-bold">{needText(row)}</span>
            </span>
            <span className="sr-only"> {t.summary.tiers[row.tier]}</span>
          </label>
        ))}
      </div>
      {selected && (
        <button
          type="button"
          onClick={onClear}
          className="w-fit text-sm text-muted underline hover:text-fg"
        >
          {t.summary.clearTarget}
        </button>
      )}
    </fieldset>
  );
}
