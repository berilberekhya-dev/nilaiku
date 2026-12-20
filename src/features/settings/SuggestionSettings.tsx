import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { NumberInput } from '@/components/ui/NumberInput';
import { toast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';
import { saveProfile } from '@/db/repo';
import type { Profile } from '@/db/types';

/** The margins behind realistis / usaha / try hard, and the pace assumed before any score. */
export function SuggestionSettings({ profile }: { profile: Profile }) {
  const [realistic, setRealistic] = useState<number | null>(profile.realisticMargin);
  const [effort, setEffort] = useState<number | null>(profile.effortMargin);
  const [pace, setPace] = useState<number | null>(profile.defaultPace);

  const save = async () => {
    await saveProfile({
      realisticMargin: realistic ?? profile.realisticMargin,
      effortMargin: Math.max(effort ?? profile.effortMargin, realistic ?? profile.realisticMargin),
      defaultPace: pace ?? profile.defaultPace,
    });
    toast(t.common.saved);
  };

  const field = (
    label: string,
    value: number | null,
    set: (v: number | null) => void,
    max = 100,
  ) => (
    <label className="grid gap-1.5">
      <span className="font-heading text-sm font-medium">{label}</span>
      <NumberInput
        aria-label={label}
        value={value}
        onCommit={set}
        live
        min={0}
        max={max}
        allowEmpty={false}
      />
    </label>
  );
  return (
    <section aria-label={t.settings.suggestions}>
      <Card className="grid gap-4">
        <h2 className="font-heading text-2xl">{t.settings.suggestions}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {field(t.settings.realisticMargin, realistic, setRealistic, 50)}
          {field(t.settings.effortMargin, effort, setEffort, 50)}
          {field(t.settings.defaultPace, pace, setPace)}
        </div>
        <Button className="justify-self-start" onClick={save}>
          {t.common.save}
        </Button>
      </Card>
    </section>
  );
}
