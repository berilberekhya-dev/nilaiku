import { Tabs } from 'radix-ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { EmptyState } from '@/components/decor/EmptyState';
import { t } from '@/copy/id';
import { filterTasks, type TaskFilter } from '@/lib/tasks';
import { useUi } from '@/store/ui';
import { BoardView } from './BoardView';
import { CalendarView } from './CalendarView';
import { FilterChips } from './FilterChips';
import { ListView } from './ListView';
import { QuickAddBar } from './QuickAddBar';
import { TaskPanel } from './TaskPanel';
import { useCourseInfos, useTasks } from './useTasks';

const VIEWS = ['papan', 'daftar', 'kalender'] as const;

export function TasksPage() {
  const tasks = useTasks();
  const courses = useCourseInfos();
  const view = useUi((s) => s.tasksView);
  const setView = useUi((s) => s.setTasksView);
  const [filter, setFilter] = useState<TaskFilter>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const addRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // N: new task, /: search. Not while typing somewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey)
        return;
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        addRef.current?.focus();
      } else if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const shown = useMemo(
    () => (tasks ? filterTasks(tasks, filter, new Date()) : []),
    [tasks, filter],
  );
  const tags = useMemo(() => [...new Set((tasks ?? []).flatMap((x) => x.tags))].sort(), [tasks]);
  if (tasks === undefined || courses === undefined) return <BouncingCellLoader />;
  const filtered = Object.keys(filter).length > 0;

  return (
    <section className="grid gap-5">
      <h1 className="font-heading text-3xl">{t.pages.tasks}</h1>
      <QuickAddBar inputRef={addRef} />
      <FilterChips
        filter={filter}
        onChange={setFilter}
        courses={Object.values(courses)}
        tags={tags}
        searchRef={searchRef}
      />
      <Tabs.Root
        value={view}
        onValueChange={(v) => setView(v as (typeof VIEWS)[number])}
        className="grid gap-4"
      >
        <Tabs.List aria-label={t.tasks.viewsLabel} className="flex w-fit gap-1.5">
          {VIEWS.map((v) => (
            <Tabs.Trigger
              key={v}
              value={v}
              className="rounded-full border-2 border-line bg-card px-5 py-1.5 font-heading data-[state=active]:bg-grape data-[state=active]:text-ink data-[state=active]:shadow-[3px_3px_0_0_var(--color-line)]"
            >
              {t.tasks.views[v]}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {tasks.length === 0 && view !== 'kalender' ? (
          <EmptyState title={t.pages.tasks} body={t.tasks.empty} />
        ) : shown.length === 0 && filtered && view !== 'kalender' ? (
          <p className="text-muted">{t.tasks.emptyFiltered}</p>
        ) : (
          <>
            <Tabs.Content value="papan">
              <BoardView tasks={shown} courses={courses} onOpen={setOpenId} />
            </Tabs.Content>
            <Tabs.Content value="daftar">
              <ListView tasks={shown} courses={courses} onOpen={setOpenId} />
            </Tabs.Content>
            <Tabs.Content value="kalender">
              <CalendarView tasks={shown} courses={courses} onOpen={setOpenId} />
            </Tabs.Content>
          </>
        )}
      </Tabs.Root>
      <TaskPanel taskId={openId} courses={Object.values(courses)} onClose={() => setOpenId(null)} />
    </section>
  );
}
