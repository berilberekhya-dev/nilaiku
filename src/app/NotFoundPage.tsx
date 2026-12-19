import { Link } from 'react-router';
import { t } from '@/copy/id';

export function NotFoundPage() {
  return (
    <section className="grid justify-items-center gap-4 py-16 text-center">
      <h1 className="font-heading text-3xl">{t.notFound.title}</h1>
      <p className="text-muted">{t.notFound.body}</p>
      <Link
        to="/"
        className="sticker rounded-full bg-grape px-6 py-3 font-heading text-lg font-medium text-ink"
      >
        {t.notFound.home}
      </Link>
    </section>
  );
}
