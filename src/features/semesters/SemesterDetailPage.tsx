import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { EmptyState } from '@/components/decor/EmptyState';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonClass';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EditableText } from '@/components/ui/EditableText';
import { NumberInput } from '@/components/ui/NumberInput';
import { undoToast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';
import { useGradingSettings, useSemesterTree } from '@/db/hooks';
import { deleteSemester, restore, updateSemester } from '@/db/repo';
import { getSampleSemesterId, removeSample } from '@/db/seed';
import { ips } from '@/lib/grading';
import { formatGpa } from '@/lib/numbers';
import { CourseGrid } from './CourseGrid';
import { CourseDialog } from './CourseDialog';
import { GpaStat } from './GpaStat';
import { IpsPlanCard } from './IpsPlanCard';
import { IpsTable } from './IpsTable';

export function SemesterDetailPage() {
  const { semesterId = '' } = useParams();
  const semester = useSemesterTree(semesterId);
  const sampleId = useLiveQuery(() => getSampleSemesterId(), []);
  const settings = useGradingSettings();
  const gpa = useMemo(() => (semester ? ips(semester, settings) : null), [semester, settings]);
  const navigate = useNavigate();

  if (semester === undefined) return <BouncingCellLoader />;
  if (semester === null || gpa === null) {
    return (
      <EmptyState
        title={t.pages.semester}
        body={t.courses.semesterNotFound}
        action={
          <Link to="/nilai" className={buttonClass()}>
            {t.semesters.back}
          </Link>
        }
      />
    );
  }

  const isSample = sampleId === semester.id;
  const remove = async () => {
    const deleted = isSample ? await removeSample() : await deleteSemester(semester.id);
    if (deleted) {
      undoToast(isSample ? t.semesters.sampleRemoved : t.semesters.deleted, () => restore(deleted));
    }
    navigate('/nilai');
  };

  return (
    <section className="grid gap-6">
      <Link to="/nilai" className="inline-flex w-fit items-center gap-1 text-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden />
        {t.semesters.back}
      </Link>

      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <EditableText
            as="h1"
            value={semester.name}
            label={t.semesters.rename}
            onCommit={(name) => updateSemester(semester.id, { name })}
            className="font-heading text-3xl"
          />
          <span className="flex flex-wrap gap-2">
            {isSample && <Chip color="sunshine">{t.semesters.sample}</Chip>}
            {semester.academicYear && <Chip color="sky">{semester.academicYear}</Chip>}
            {semester.term && <Chip>{t.semesters.terms[semester.term]}</Chip>}
          </span>
        </div>
        <div className="flex gap-2">
          <CourseDialog semesterId={semester.id}>
            <Button>{t.courses.add}</Button>
          </CourseDialog>
          <Button variant="secondary" onClick={remove}>
            {isSample ? t.semesters.removeSample : t.semesters.deleteIt}
          </Button>
        </div>
      </header>

      <Card className="grid gap-4 bg-grape/25">
        <div className="flex flex-wrap items-end gap-x-10 gap-y-3">
          <GpaStat label={t.gpa.ipsProjected} value={gpa.projected.value} big />
          <GpaStat label={t.gpa.ipsActual} value={gpa.actual.value} />
          <label className="grid gap-1.5 sm:ml-auto">
            <span className="text-sm text-muted">{t.gpa.targetIps}</span>
            <NumberInput
              aria-label={t.gpa.targetIps}
              value={semester.targetIps ?? null}
              onCommit={(v) => updateSemester(semester.id, { targetIps: v ?? undefined })}
              min={0}
              max={4}
              className="w-28"
            />
          </label>
        </div>
        {semester.targetIps != null && gpa.projected.value !== null && (
          <div className="grid gap-1.5">
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={semester.targetIps}
              aria-valuenow={Math.min(gpa.projected.value, semester.targetIps)}
              aria-label={t.gpa.targetBar}
              className="h-3 overflow-hidden rounded-full border-2 border-line bg-card"
            >
              <div
                className="h-full bg-mint"
                style={{
                  width: `${Math.min(100, (gpa.projected.value / semester.targetIps) * 100)}%`,
                }}
              />
            </div>
            <p className="text-sm">
              {t.gpa.targetProgress(formatGpa(gpa.projected.value), formatGpa(semester.targetIps))}
            </p>
          </div>
        )}
      </Card>

      {semester.targetIps != null && semester.courses.length > 0 && (
        <IpsPlanCard semester={semester} target={semester.targetIps} settings={settings} />
      )}

      {semester.courses.length === 0 ? (
        <EmptyState title={t.courses.emptyTitle} body={t.courses.emptyBody} />
      ) : (
        <>
          <CourseGrid courses={semester.courses} settings={settings} />
          <IpsTable semester={semester} gpa={gpa} settings={settings} />
        </>
      )}
    </section>
  );
}
