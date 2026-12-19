import { ArrowLeft } from 'lucide-react';
import { Accordion } from 'radix-ui';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { EmptyState } from '@/components/decor/EmptyState';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonClass';
import { Chip } from '@/components/ui/Chip';
import { undoToast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';
import { useCourseTree, useGradingSettings } from '@/db/hooks';
import { deleteCourse, restore } from '@/db/repo';
import { courseSummary, effectiveWeights } from '@/lib/grading';
import { tone, type ColorKey } from '@/lib/colors';
import { CourseDialog } from '@/features/semesters/CourseDialog';
import { ComponentAccordionItem } from './ComponentAccordion';
import { ComponentDialog } from './ComponentDialog';
import { WeightBar } from './WeightBar';

export function CourseDetailPage() {
  const { courseId = '' } = useParams();
  const found = useCourseTree(courseId);
  const settings = useGradingSettings();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState<string[]>([]);

  const course = found?.course;
  const summary = useMemo(
    () => (course ? courseSummary(course, settings) : null),
    [course, settings],
  );
  const weights = useMemo(() => (course ? effectiveWeights(course) : {}), [course]);

  if (found === undefined) return <BouncingCellLoader />;
  if (found === null || !course || !summary) {
    return (
      <EmptyState
        title={t.pages.course}
        body={t.courses.notFound}
        action={
          <Link to="/nilai" className={buttonClass()}>
            {t.semesters.back}
          </Link>
        }
      />
    );
  }

  const { semester } = found;
  const ids = course.components.map((c) => c.id);
  const remove = async () => {
    const deleted = await deleteCourse(course.id);
    undoToast(t.courses.deleted, () => restore(deleted));
    navigate(`/nilai/${semester.id}`);
  };

  return (
    <section className="grid gap-6">
      <Link
        to={`/nilai/${semester.id}`}
        className="inline-flex w-fit items-center gap-1 text-muted hover:text-fg"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t.courses.back}
      </Link>

      <header
        className="flex flex-wrap items-center justify-between gap-3"
        style={tone(course.color as ColorKey)}
      >
        <div className="flex items-center gap-4">
          <span className="grid size-16 place-items-center rounded-2xl border-2 border-line bg-(--c) text-4xl">
            {course.emoji}
          </span>
          <div className="grid gap-1">
            <h1 className="font-heading text-3xl">{course.name}</h1>
            <span className="flex gap-2">
              <Chip>{t.courses.sks(course.sks)}</Chip>
              {course.code && <Chip>{course.code}</Chip>}
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          <CourseDialog semesterId={semester.id} course={course}>
            <Button variant="secondary">{t.common.edit}</Button>
          </CourseDialog>
          <Button variant="secondary" onClick={remove}>
            {t.courses.deleteIt}
          </Button>
        </div>
      </header>

      <div className="grid gap-6">
        <h2 className="font-heading text-2xl">{t.grades.heading}</h2>
        <WeightBar course={course} summary={summary} />
        <Accordion.Root
          type="multiple"
          value={ids.filter((id) => !collapsed.includes(id))}
          onValueChange={(open) => setCollapsed(ids.filter((id) => !open.includes(id)))}
          className="grid gap-4"
        >
          {course.components.map((c) => (
            <ComponentAccordionItem
              key={c.id}
              component={c}
              stat={summary.components.find((s) => s.componentId === c.id)!}
              weights={weights}
            />
          ))}
        </Accordion.Root>
        <ComponentDialog courseId={course.id}>
          <Button variant="secondary" className="justify-self-start">
            {t.grades.addComponent}
          </Button>
        </ComponentDialog>
      </div>
    </section>
  );
}
