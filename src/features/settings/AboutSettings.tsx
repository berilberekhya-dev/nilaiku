import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonClass';
import { Card } from '@/components/ui/Card';
import { t } from '@/copy/id';
import { installApp, useInstallState } from '@/lib/installPrompt';

/** Version, how to install the app, the privacy page and a thank-you. */
export function AboutSettings() {
  const install = useInstallState();
  return (
    <section aria-label={t.about.heading}>
      <Card className="grid gap-4">
        <h2 className="font-heading text-2xl">{t.about.heading}</h2>
        <p>{t.about.version(import.meta.env.VITE_APP_VERSION)}</p>
        <div className="grid gap-2">
          <p className="text-muted">
            {install === 'installed' ? t.about.installed : t.about.installHint}
          </p>
          {install === 'available' && (
            <Button
              variant="secondary"
              className="justify-self-start"
              onClick={() => void installApp()}
            >
              {t.about.install}
            </Button>
          )}
          {install === 'ios' && <p>{t.about.installIos}</p>}
          {install === 'other' && <p>{t.about.installOther}</p>}
        </div>
        <Link to="/privasi" className={buttonClass('ghost', 'md', 'justify-self-start')}>
          {t.about.privacy}
        </Link>
        <p className="font-heading text-lg">{t.about.made}</p>
      </Card>
    </section>
  );
}
