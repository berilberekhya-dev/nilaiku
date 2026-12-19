import { t } from '@/copy/id';

/** Empty page for a route whose real screen is built in a later milestone. */
export function Stub({ title }: { title: string }) {
  return (
    <section className="p-6">
      <h1 className="font-heading text-3xl">{title}</h1>
      <p className="mt-2 text-muted">{t.common.soon}</p>
    </section>
  );
}
