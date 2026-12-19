import { cloneScale, DEFAULT_SETTINGS, PRESET_ITB } from '@/lib/grading';
import { db } from '../db';
import { getUserId } from '../identity';
import type { Profile, SyncFields } from '../types';
import { save, stamp } from './core';

export const getProfile = () => db.profiles.get(getUserId());

type ProfilePatch = Partial<Omit<Profile, keyof SyncFields | 'id'>>;

const defaults = (): Profile => ({
  ...stamp(),
  id: getUserId(),
  nickname: '',
  university: 'ITB',
  defaultScale: cloneScale(PRESET_ITB),
  defaultPace: DEFAULT_SETTINGS.defaultPace,
  realisticMargin: DEFAULT_SETTINGS.realisticMargin,
  effortMargin: DEFAULT_SETTINGS.effortMargin,
  mascotName: 'Selly',
  onboarded: false,
});

/** Creates the profile on first save, then updates it. */
export function saveProfile(changes: ProfilePatch): Promise<void> {
  return db.transaction('rw', db.profiles, db.outbox, async () => {
    const current = (await db.profiles.get(getUserId())) ?? defaults();
    await save('profiles', [{ ...current, ...changes }]);
  });
}

/** Other universities start from the ITB numbers as an editable custom scale. */
export const completeOnboarding = (
  input: Pick<Profile, 'nickname' | 'university' | 'faculty' | 'major'>,
) =>
  saveProfile({
    ...input,
    onboarded: true,
    defaultScale:
      input.university === 'ITB'
        ? cloneScale(PRESET_ITB)
        : { ...cloneScale(PRESET_ITB), presetId: 'custom' },
  });
