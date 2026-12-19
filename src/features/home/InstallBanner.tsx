import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonClass';
import { Card } from '@/components/ui/Card';
import { t } from '@/copy/id';
import { installApp, useInstallState } from '@/lib/installPrompt';
import { useUi } from '@/store/ui';

/** A one-line nudge to install the app, only where installing is possible and until she waves it off. */
export function InstallBanner() {
  const state = useInstallState();
  const hidden = useUi((s) => s.installHidden);
  const hide = useUi((s) => s.hideInstall);
  if (hidden || (state !== 'available' && state !== 'ios')) return null;
  return (
    <Card className="flex flex-wrap items-center gap-3 bg-sunshine/40">
      <p className="mr-auto font-heading text-lg">{t.about.installBanner}</p>
      {state === 'available' ? (
        <Button size="sm" onClick={() => void installApp()}>
          {t.about.install}
        </Button>
      ) : (
        <Link to="/pengaturan" className={buttonClass('secondary', 'sm')}>
          {t.about.heading}
        </Link>
      )}
      <Button size="sm" variant="ghost" onClick={hide}>
        {t.about.installBannerHide}
      </Button>
    </Card>
  );
}
