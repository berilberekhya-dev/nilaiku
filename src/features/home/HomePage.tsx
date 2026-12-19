import { Link } from 'react-router';
import { Selly } from '@/components/mascot/Selly';
import { buttonClass } from '@/components/ui/buttonClass';
import { t } from '@/copy/id';
import { useProfile } from '@/db/hooks';
import { greeting } from '@/lib/dates';

export function HomePage() {
  const profile = useProfile();
  const part = greeting(new Date());
  return (
    <section className="grid gap-6">
      <div className="flex items-center gap-4">
        <Selly size={88} className="shrink-0" />
        <div>
          <h1 className="font-heading text-3xl">
            {t.home.greeting(part, profile?.nickname ?? '')} {t.home.greetingEmoji[part]}
          </h1>
          <p className="mt-1 text-muted">{t.home.intro}</p>
        </div>
      </div>
      <Link to="/nilai" className={buttonClass('primary', 'md', 'justify-self-start')}>
        {t.home.toGrades}
      </Link>
    </section>
  );
}
