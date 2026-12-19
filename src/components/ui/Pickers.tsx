import { t } from '@/copy/id';
import { COLOR_KEYS, tone, type CourseColor } from '@/lib/colors';
import { SCIENCE_EMOJIS } from '@/lib/emojis';

const choice =
  'grid place-items-center rounded-2xl border-2 border-transparent peer-checked:border-line ' +
  'peer-checked:shadow-[3px_3px_0_0_var(--color-line)] peer-focus-visible:outline-3 peer-focus-visible:outline-line peer-focus-visible:outline-offset-2';

/** Radio grid of 20 science emojis. Real radio inputs, so arrow keys and screen readers just work. */
export function EmojiPicker({ value, onChange }: { value: string; onChange: (e: string) => void }) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="font-heading text-sm font-medium">{t.courses.emojiLabel}</legend>
      <div className="grid grid-cols-5 gap-1 sm:grid-cols-10">
        {SCIENCE_EMOJIS.map((emoji) => (
          <label key={emoji} className="relative">
            <input
              type="radio"
              name="emoji"
              value={emoji}
              checked={value === emoji}
              onChange={() => onChange(emoji)}
              className="peer sr-only"
            />
            <span className={`${choice} size-10 text-2xl`}>{emoji}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Radio swatches for the six candy colors. */
export function ColorPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (c: CourseColor) => void;
}) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="font-heading text-sm font-medium">{t.courses.colorLabel}</legend>
      <div className="flex flex-wrap gap-2">
        {COLOR_KEYS.map((color) => (
          <label key={color} className="relative" style={tone(color)}>
            <input
              type="radio"
              name="color"
              value={color}
              checked={value === color}
              onChange={() => onChange(color)}
              className="peer sr-only"
            />
            <span className={`${choice} size-10`}>
              <span className="size-7 rounded-full border-2 border-line bg-(--c)" />
            </span>
            <span className="sr-only">{t.courses.colors[color]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
