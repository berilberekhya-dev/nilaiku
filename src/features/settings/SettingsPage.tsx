import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { t } from '@/copy/id';
import { useProfile } from '@/db/hooks';
import { AboutSettings } from './AboutSettings';
import { AccountSettings } from './AccountSettings';
import { AppearanceSettings } from './AppearanceSettings';
import { DataSettings } from './DataSettings';
import { DefaultScaleSettings } from './DefaultScaleSettings';
import { ProfileSettings } from './ProfileSettings';
import { SuggestionSettings } from './SuggestionSettings';

export function SettingsPage() {
  const profile = useProfile();
  if (profile === undefined) return <BouncingCellLoader />;
  if (profile === null) return null; // onboarding comes first, see RequireOnboarded
  return (
    <div className="grid gap-6">
      <h1 className="font-heading text-3xl">{t.pages.settings}</h1>
      <AccountSettings />
      <ProfileSettings profile={profile} />
      <DefaultScaleSettings profile={profile} />
      <SuggestionSettings profile={profile} />
      <AppearanceSettings />
      <DataSettings />
      <AboutSettings />
    </div>
  );
}
