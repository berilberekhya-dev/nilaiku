import {
  DndContext,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { id as idLocale } from 'date-fns/locale/id';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { inputClass } from '@/components/ui/Field';
import { t } from '@/copy/id';
import { createTask, updateTask } from '@/db/repo';
import type { Task } from '@/db/types';
import { cx } from '@/lib/cx';
import { PRIORITY_COLOR } from './priority';
import type { CourseInfo } from './useTasks';
import { tone } from '@/lib/colors';

const ymd = (d: Date) => format(d, 'yyyy-MM-dd');
const label = (d: Date) => format(d, 'EEEE d MMMM', { locale: idLocale });

function Chip({ task, onOpen }: { task: Task; onOpen: () => void }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: task.id });
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      onClick={onOpen}
      style={tone(PRIORITY_COLOR[task.priority])}
      className={cx(
        'w-full truncate rounded-lg border-2 border-line bg-(--c) px-1.5 py-0.5 text-left text-xs font-bold text-ink',
        task.status === 'done' && 'opacity-60 line-through',
        isDragging && 'opacity-30',
      )}
    >
      {task.title}
    </button>
  );
}

function Day({
  date,
  inMonth,
  tasks,
  grades,
  onOpen,
  onAdd,
}: {
  date: Date;
  inMonth: boolean;
  tasks: Task[];
  grades: { item: CourseInfo['items'][number]; course: CourseInfo }[];
  onOpen: (id: string) => void;
  onAdd: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `day:${ymd(date)}` });
  const today = ymd(date) === ymd(new Date());
  return (
    <li
      ref={setNodeRef}
      aria-label={label(date)}
      data-date={ymd(date)}
      className={cx(
        'grid min-h-24 content-start gap-1 rounded-xl border-2 p-1.5',
        today ? 'border-line bg-sunshine/30' : 'border-line/25 bg-card',
        !inMonth && 'border-dashed bg-page',
        isOver && 'bg-grape/30',
      )}
    >
      <span
        className={cx(
          'flex items-center justify-between text-sm font-bold',
          !inMonth && 'text-muted',
        )}
      >
        {format(date, 'd')}
        <button
          type="button"
          aria-label={t.tasks.calendar.addOn(label(date))}
          onClick={onAdd}
          className="grid size-6 place-items-center rounded-full hover:bg-grape/30"
        >
          <Plus className="size-4" aria-hidden />
        </button>
      </span>
      {tasks.map((task) => (
        <Chip key={task.id} task={task} onOpen={() => onOpen(task.id)} />
      ))}
      {grades.map(({ item, course }) => (
        <Link
          key={item.id}
          to={`/nilai/${course.semesterId}/${course.id}`}
          className="truncate rounded-lg border-2 border-dashed border-line px-1.5 py-0.5 text-xs font-bold"
        >
          {t.tasks.calendar.gradeDue(item.name)}
        </Link>
      ))}
    </li>
  );
}

function AddOnDay({ day, onClose }: { day: Date | null; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const create = async () => {
    if (!title.trim() || !day) return;
    await createTask({ title: title.trim(), dueDate: ymd(day) });
    setTitle('');
    onClose();
  };
  return (
    <Dialog open={day !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={day ? t.tasks.calendar.newOn(label(day)) : t.tasks.untitled}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
          className="grid gap-3"
        >
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label={t.tasks.panel.titleLabel}
            className={inputClass}
          />
          <Button type="submit" disabled={!title.trim()}>
            {t.tasks.quickAddButton}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Month or week grid with tasks, grade items that fall due, and drag a task to move its deadline. */
export function CalendarView({
  tasks,
  courses,
  onOpen,
}: {
  tasks: Task[];
  courses: Record<string, CourseInfo>;
  onOpen: (id: string) => void;
}) {
  const [cursor, setCursor] = useState(() => new Date());
  const [mode, setMode] = useState<'bulan' | 'minggu'>('bulan');
  const [adding, setAdding] = useState<Date | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
  );

  const days = useMemo(
    () =>
      mode === 'bulan'
        ? eachDayOfInterval({
            start: startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 }),
            end: endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 }),
          })
        : eachDayOfInterval({
            start: startOfWeek(cursor, { weekStartsOn: 1 }),
            end: endOfWeek(cursor, { weekStartsOn: 1 }),
          }),
    [cursor, mode],
  );
  const grades = useMemo(
    () =>
      Object.values(courses).flatMap((course) =>
        course.items.filter((i) => i.dueDate && i.score === null).map((item) => ({ item, course })),
      ),
    [courses],
  );

  const step = (dir: 1 | -1) =>
    setCursor((c) => (mode === 'bulan' ? addMonths(c, dir) : addDays(c, 7 * dir)));
  const drop = (e: DragEndEvent) => {
    const over = e.over ? String(e.over.id) : '';
    if (over.startsWith('day:')) void updateTask(String(e.active.id), { dueDate: over.slice(4) });
  };

  return (
    <DndContext sensors={sensors} onDragEnd={drop}>
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="icon"
            variant="secondary"
            aria-label={t.tasks.calendar.prev}
            onClick={() => step(-1)}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Button>
          <Button
            size="icon"
            variant="secondary"
            aria-label={t.tasks.calendar.next}
            onClick={() => step(1)}
          >
            <ChevronRight className="size-5" aria-hidden />
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setCursor(new Date())}>
            {t.tasks.calendar.today}
          </Button>
          <h3 className="font-heading text-xl capitalize">
            {format(cursor, 'LLLL yyyy', { locale: idLocale })}
          </h3>
          <div className="ml-auto flex gap-1.5">
            {(['bulan', 'minggu'] as const).map((m) => (
              <Button
                key={m}
                size="sm"
                variant={mode === m ? 'primary' : 'secondary'}
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
              >
                {m === 'bulan' ? t.tasks.calendar.month : t.tasks.calendar.week}
              </Button>
            ))}
          </div>
        </div>
        <div
          className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-muted"
          aria-hidden
        >
          {t.tasks.calendar.weekdays.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <ol className="grid grid-cols-7 gap-1">
          {days.map((date) => (
            <Day
              key={ymd(date)}
              date={date}
              inMonth={mode === 'minggu' || date.getMonth() === cursor.getMonth()}
              tasks={tasks.filter((x) => x.dueDate === ymd(date))}
              grades={grades.filter((g) => g.item.dueDate === ymd(date))}
              onOpen={onOpen}
              onAdd={() => setAdding(date)}
            />
          ))}
        </ol>
      </div>
      <AddOnDay day={adding} onClose={() => setAdding(null)} />
    </DndContext>
  );
}
