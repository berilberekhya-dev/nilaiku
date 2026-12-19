import { ArrowLeft } from 'lucide-react';
import { Accordion } from 'radix-ui';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { cheer } from '@/components/mascot/sellyStore';
import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { EmptyState } from '@/components/decor/EmptyState';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonClass';
import { Chip } from '@/components/ui/Chip';
import { undoToast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';
import { useCourseTree, useGradingSettings } from '@/db/hooks';
import { deleteCourse, restore } from '@/db/repo';
import { analyze, effectiveWeights, requiredScores, simulate, suggestTargets } from '@/lib/grading';
import { celebrate } from '@/lib/celebrate';
import { formatNumber } from '@/lib/numbers';
import { useUi } from '@/store/ui';
import { tone, type ColorKey } from '@/lib/colors';
import { CourseDialog } from '@/features/semesters/CourseDialog';
import { ComponentAccordionItem } from './ComponentAccordion';
import { ComponentDialog } from './ComponentDialog';
import { CutoffChip } from './CutoffChip';
import type { ItemHint } from './ItemRow';
import { SummaryPanel } from './SummaryPanel';
import { WeightBar } from './WeightBar';

export function CourseDetailPage() {
  const { courseId = '' } = useParams();
  const found = useCourseTree(courseId);
  const settings = useGradingSettings();
  const navigate = useNavigate();
  const distribution = useUi((s) => s.distribution);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [simulating, setSimulating] = useState(false);
  const [planned, setPlanned] = useState<Record<string, number>>({});

  const course = found?.course;
  const analysis = useMemo(() => (course ? analyze(course, settings) : null), [course, settings]);
  const summary = analysis?.summary ?? null;
  const weights = useMemo(() => (course ? effectiveWeights(course) : {}), [course]);
  const suggestions = useMemo(
    () => (course ? suggestTargets(course, settings) : null),
    [course, settings],
  );
  const required = useMemo(
    () => (course?.targetGrade ? requiredScores(course, course.targetGrade, settings) : null),
    [course, settings],
  );
  const simulated = useMemo(
    () => (course && simulating ? simulate(course, planned, settings) : null),
    [course, simulating, planned, settings],
  );
  const hints = useMemo(() => {
    const out: Record<string, ItemHint> = {};
    for (const r of analysis?.remaining ?? []) {
      const hint: ItemHint = {};
      if (required?.status === 'secured') hint.pill = { text: t.summary.safe, safe: true };
      const need = required?.perItem.find((p) => p.itemId === r.item.id);
      if (need) {
        const score = distribution === 'rata' ? need.evenRaw : need.targetRaw;
        hint.pill = { text: t.summary.need(formatNumber(score)), safe: false };
      }
      if (simulating) {
        hint.plan = {
          // start the slider at the pace she is on, in the item's own scale, in steps of 0.5
          value: planned[r.item.id] ?? Math.round((r.pace * r.item.maxScore) / 50) / 2,
          onChange: (v) => setPlanned((p) => ({ ...p, [r.item.id]: v })),
        };
      }
      out[r.item.id] = hint;
    }
    return out;
  }, [analysis, required, distribution, simulating, planned]);

  // the chosen target is safe now: confetti in the course color, once per course and letter
  const securedKey =
    course && course.targetGrade && required?.status === 'secured'
      ? `target:${course.id}:${course.targetGrade}`
      : null;
  const securedColor = (course?.color ?? 'mint') as ColorKey;
  useEffect(() => {
    if (!securedKey) return;
    celebrate(securedKey, securedColor);
    cheer('target-reached');
  }, [securedKey, securedColor]);

  if (found === undefined) return <BouncingCellLoader />;
  if (found === null || !course || !summary || !suggestions) {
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

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <aside className="lg:col-start-2 lg:row-start-1 lg:sticky lg:top-6 lg:self-start">
          <SummaryPanel
            course={course}
            summary={summary}
            shown={simulated ?? summary}
            suggestions={suggestions}
            required={required}
            simulating={simulating}
            onToggleSimulation={() => {
              setSimulating((on) => !on);
              setPlanned({});
            }}
            onResetSimulation={() => setPlanned({})}
          />
        </aside>

        <div className="grid gap-6 lg:col-start-1 lg:row-start-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading text-2xl">{t.grades.heading}</h2>
            <CutoffChip course={course} />
          </div>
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
                hints={hints}
                scale={course.scale}
              />
            ))}
          </Accordion.Root>
          <ComponentDialog courseId={course.id}>
            <Button variant="secondary" className="justify-self-start">
              {t.grades.addComponent}
            </Button>
          </ComponentDialog>
        </div>
      </div>
    </section>
  );
}
