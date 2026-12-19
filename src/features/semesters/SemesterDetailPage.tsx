import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { EmptyState } from '@/components/decor/EmptyState';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonClass';
import { Chip } from '@/components/ui/Chip';
import { EditableText } from '@/components/ui/EditableText';
import { undoToast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';
import { useSemesterTree } from '@/db/hooks';
import { deleteSemester, restore, updateSemester } from '@/db/repo';
import { getSampleSemesterId, removeSample } from '@/db/seed';
import { tone, type ColorKey } from '@/lib/colors';
import { CourseDialog } from './CourseDialog';

export function SemesterDetailPage() {
  const { semesterId = '' } = useParams();
  const semester = useSemesterTree(semesterId);
  const sampleId = useLiveQuery(() => getSampleSemesterId(), []);
  const navigate = useNavigate();

  if (semester === undefined) return <BouncingCellLoader />;
  if (semester === null) {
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

      {semester.courses.length === 0 ? (
        <EmptyState title={t.courses.emptyTitle} body={t.courses.emptyBody} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {semester.courses.map((c) => (
            <li key={c.id}>
              <Link
                to={`/nilai/${semester.id}/${c.id}`}
                style={tone(c.color as ColorKey)}
                className="sticker flex h-full items-center gap-4 rounded-card bg-card p-5 transition-transform hover:-translate-y-0.5"
              >
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl border-2 border-line bg-(--c) text-3xl">
                  {c.emoji}
                </span>
                <span className="grid gap-1">
                  <span className="font-heading text-xl">{c.name}</span>
                  <span className="text-muted">{t.courses.sks(c.sks)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
