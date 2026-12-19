import { Card } from '@/components/ui/Card';
import { Field, inputClass } from '@/components/ui/Field';
import { t } from '@/copy/id';
import { useUi } from '@/store/ui';

/** Device-only looks: pagi or senja theme, reduced motion, and the pop sounds. */
export function AppearanceSettings() {
  const theme = useUi((s) => s.theme);
  const setTheme = useUi((s) => s.setTheme);
  const motion = useUi((s) => s.reduceMotion);
  const setMotion = useUi((s) => s.setReduceMotion);
  const sound = useUi((s) => s.sound);
  const setSound = useUi((s) => s.setSound);
  return (
    <section aria-label={t.settings.appearance}>
      <Card className="grid gap-4">
        <h2 className="font-heading text-2xl">{t.settings.appearance}</h2>
        <p className="text-muted">{t.settings.appearanceNote}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.settings.theme}>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as typeof theme)}
              className={inputClass}
            >
              {(['pagi', 'senja'] as const).map((v) => (
                <option key={v} value={v}>
                  {t.settings.themes[v]}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t.settings.reduceMotion}>
            <select
              value={motion}
              onChange={(e) => setMotion(e.target.value as typeof motion)}
              className={inputClass}
            >
              {(['system', 'on', 'off'] as const).map((v) => (
                <option key={v} value={v}>
                  {t.settings.motionModes[v]}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <label className="flex items-center gap-2 font-heading">
          <input
            type="checkbox"
            checked={sound}
            onChange={(e) => setSound(e.target.checked)}
            className="size-5 accent-grape"
          />
          {t.settings.soundToggle}
        </label>
      </Card>
    </section>
  );
}
