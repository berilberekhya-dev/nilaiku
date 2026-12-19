import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, inputClass } from '@/components/ui/Field';
import { toast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';
import { saveProfile } from '@/db/repo';
import type { Profile } from '@/db/types';

export function ProfileSettings({ profile }: { profile: Profile }) {
  const [nickname, setNickname] = useState(profile.nickname);
  const [university, setUniversity] = useState(profile.university);
  const [faculty, setFaculty] = useState(profile.faculty ?? '');
  const [major, setMajor] = useState(profile.major ?? '');
  const [mascotName, setMascotName] = useState(profile.mascotName);

  const save = async () => {
    await saveProfile({
      nickname: nickname.trim() || profile.nickname,
      university: university.trim() || profile.university,
      faculty: faculty.trim() || undefined,
      major: major.trim() || undefined,
      mascotName: mascotName.trim() || profile.mascotName,
    });
    toast(t.common.saved);
  };

  const text = (label: string, value: string, set: (v: string) => void) => (
    <Field label={label}>
      <input value={value} onChange={(e) => set(e.target.value)} className={inputClass} />
    </Field>
  );
  return (
    <section aria-label={t.settings.profile}>
      <Card className="grid gap-4">
        <h2 className="font-heading text-2xl">{t.settings.profile}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {text(t.settings.nickname, nickname, setNickname)}
          {text(t.settings.mascot, mascotName, setMascotName)}
          {text(t.settings.university, university, setUniversity)}
          {text(t.settings.faculty, faculty, setFaculty)}
          {text(t.settings.major, major, setMajor)}
        </div>
        <Button className="justify-self-start" onClick={save}>
          {t.common.save}
        </Button>
      </Card>
    </section>
  );
}
