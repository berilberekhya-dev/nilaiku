import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { EmptyState } from '@/components/decor/EmptyState';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { t } from '@/copy/id';
import { useSemesterTrees } from '@/db/hooks';
import { AddSemesterDialog } from './AddSemesterDialog';

export function SemesterListPage() {
  const semesters = useSemesterTrees();
  if (semesters === undefined) return <BouncingCellLoader />;
  const defaultName = t.semesters.defaultName(semesters.length + 1);

  return (
    <section className="grid gap-6">
      <h1 className="font-heading text-3xl">{t.pages.grades}</h1>
      {semesters.length === 0 ? (
        <EmptyState
          title={t.semesters.emptyTitle}
          body={t.semesters.emptyBody}
          action={
            <AddSemesterDialog defaultName={defaultName}>
              <Button>{t.semesters.add}</Button>
            </AddSemesterDialog>
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {semesters.map((s) => (
            <li key={s.id}>
              <Link
                to={`/nilai/${s.id}`}
                className="sticker grid h-full gap-2 rounded-card bg-card p-5 transition-transform hover:-translate-y-0.5"
              >
                <span className="font-heading text-xl">{s.name}</span>
                <span className="text-muted">
                  {t.semesters.counts(
                    s.courses.length,
                    s.courses.reduce((sum, c) => sum + c.sks, 0),
                  )}
                </span>
                {(s.academicYear || s.term) && (
                  <span className="flex flex-wrap gap-2">
                    {s.academicYear && <Chip color="sky">{s.academicYear}</Chip>}
                    {s.term && <Chip>{t.semesters.terms[s.term]}</Chip>}
                  </span>
                )}
              </Link>
            </li>
          ))}
          <li>
            <AddSemesterDialog defaultName={defaultName}>
              <button
                type="button"
                className="grid h-full min-h-28 w-full place-items-center gap-1 rounded-card border-2 border-dashed border-line p-5 font-heading text-lg hover:bg-grape/15"
              >
                <Plus className="size-6" aria-hidden />
                {t.semesters.add}
              </button>
            </AddSemesterDialog>
          </li>
        </ul>
      )}
    </section>
  );
}
