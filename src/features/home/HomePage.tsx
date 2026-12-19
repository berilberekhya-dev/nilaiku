import { useMemo } from 'react';
import { Link } from 'react-router';
import { LiveSelly } from '@/components/mascot/LiveSelly';
import { buttonClass } from '@/components/ui/buttonClass';
import { t } from '@/copy/id';
import { useGradingSettings, useProfile, useSemesterTrees } from '@/db/hooks';
import { pickActiveSemester } from '@/lib/activeSemester';
import { insightOfDay } from '@/lib/dayInsight';
import { greeting } from '@/lib/dates';
import { semesterStats } from '@/lib/stats';
import { doneThisWeek } from '@/lib/tasks';
import { useCourseInfos, useTasks } from '@/features/tasks/useTasks';
import { useUi } from '@/store/ui';
import { CourseStrip } from './CourseStrip';
import { InstallBanner } from './InstallBanner';
import { InsightCard } from './InsightCard';
import { IpsHeroCard } from './IpsHeroCard';
import { SproutWidget } from './SproutWidget';
import { TodayTasks } from './TodayTasks';
import { UpcomingList } from './UpcomingList';
import { WeekCard } from './WeekCard';

export function HomePage() {
  const profile = useProfile();
  const semesters = useSemesterTrees();
  const settings = useGradingSettings();
  const tasks = useTasks() ?? [];
  const courses = useCourseInfos() ?? {};
  const part = greeting(new Date());
  const stats = useMemo(
    () => (semesters ? semesterStats(semesters, settings) : null),
    [semesters, settings],
  );
  const active = semesters ? pickActiveSemester(semesters) : null;
  const distribution = useUi((s) => s.distribution);
  const insight = active ? insightOfDay(active, new Date(), distribution, settings) : null;

  return (
    <section className="grid gap-6">
      <div className="flex items-center gap-4">
        <LiveSelly size={88} className="shrink-0" />
        <div>
          <h1 className="font-heading text-3xl">
            {t.home.greeting(part, profile?.nickname ?? '')} {t.home.greetingEmoji[part]}
          </h1>
          <p className="mt-1 text-muted">{t.home.intro}</p>
        </div>
      </div>

      <InstallBanner />
      {active && stats && (
        <IpsHeroCard
          semesterName={active.name}
          ips={stats.perSemester[active.id]!}
          ipk={stats.ipk}
          history={(semesters ?? []).flatMap((s) => stats.perSemester[s.id]!.projected.value ?? [])}
        />
      )}
      {insight && <InsightCard insight={insight} />}
      {active && active.courses.length > 0 && (
        <CourseStrip courses={active.courses} settings={settings} />
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <TodayTasks tasks={tasks} />
        <UpcomingList tasks={tasks} courses={courses} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <WeekCard tasks={tasks} />
        <SproutWidget doneThisWeek={doneThisWeek(tasks, new Date())} />
      </div>

      <Link to="/nilai" className={buttonClass('primary', 'md', 'justify-self-start')}>
        {t.home.toGrades}
      </Link>
    </section>
  );
}
