import { Card } from '@/components/ui/Card';
import { toast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';
import { saveProfile } from '@/db/repo';
import type { Profile } from '@/db/types';
import { ScaleEditor } from '@/features/course/ScaleEditor';

/** The template that new mata kuliah copy their cut-offs from. Existing courses never change. */
export function DefaultScaleSettings({ profile }: { profile: Profile }) {
  return (
    <section aria-label={t.settings.defaultScale}>
      <Card className="grid gap-4">
        <h2 className="font-heading text-2xl">{t.settings.defaultScale}</h2>
        <p className="text-muted">{t.settings.defaultScaleNote}</p>
        <ScaleEditor
          full
          scale={profile.defaultScale}
          onSave={async (defaultScale) => {
            await saveProfile({ defaultScale });
            toast(t.common.saved);
          }}
        />
      </Card>
    </section>
  );
}
