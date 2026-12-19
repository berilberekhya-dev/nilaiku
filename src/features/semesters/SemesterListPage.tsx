import { Plus } from 'lucide-react';
import { lazy, Suspense, useMemo } from 'react';
import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { EmptyState } from '@/components/decor/EmptyState';
import { TiltCard } from '@/components/motion/TiltCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { t } from '@/copy/id';
import { useGradingSettings, useSemesterTrees } from '@/db/hooks';
import { semesterStats } from '@/lib/stats';
import { AddSemesterDialog } from './AddSemesterDialog';
import { IpkHero } from './IpkHero';
import { SemesterCard } from './SemesterCard';

const IpsChart = lazy(() => import('./IpsChart'));

export function SemesterListPage() {
  const semesters = useSemesterTrees();
  const settings = useGradingSettings();
  const stats = useMemo(
    () => (semesters ? semesterStats(semesters, settings) : null),
    [semesters, settings],
  );
  if (semesters === undefined || !stats) return <BouncingCellLoader />;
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
        <>
          <IpkHero ipk={stats.ipk} />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {semesters.map((s) => (
              <li key={s.id}>
                <TiltCard>
                  <SemesterCard semester={s} gpa={stats.perSemester[s.id]!} settings={settings} />
                </TiltCard>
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
          {semesters.length >= 2 && (
            <Card className="grid gap-3">
              <h2 className="font-heading text-xl">{t.gpa.chart}</h2>
              <Suspense fallback={<BouncingCellLoader />}>
                <IpsChart
                  points={semesters.map((s) => ({
                    name: s.name,
                    aktual: stats.perSemester[s.id]!.actual.value,
                    proyeksi: stats.perSemester[s.id]!.projected.value,
                  }))}
                />
              </Suspense>
            </Card>
          )}
        </>
      )}
    </section>
  );
}
