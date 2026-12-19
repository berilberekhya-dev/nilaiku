import { Link } from 'react-router';
import { buttonClass } from '@/components/ui/buttonClass';
import { Card } from '@/components/ui/Card';
import { t } from '@/copy/id';

export function PrivacyPage() {
  const sections = [t.privacy.stored, t.privacy.visible, t.privacy.device, t.privacy.remove];
  return (
    <section className="grid max-w-2xl gap-5">
      <h1 className="font-heading text-3xl">{t.privacy.title}</h1>
      {sections.map((s) => (
        <Card key={s.heading} className="grid gap-2">
          <h2 className="font-heading text-xl">{s.heading}</h2>
          <p>{s.body}</p>
        </Card>
      ))}
      <Link to="/pengaturan" className={buttonClass('secondary', 'md', 'justify-self-start')}>
        {t.privacy.remove.link}
      </Link>
    </section>
  );
}
