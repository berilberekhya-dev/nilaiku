import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { useState } from 'react';
import { Chip } from '@/components/ui/Chip';
import { t } from '@/copy/id';
import type { Task } from '@/db/types';
import { cx } from '@/lib/cx';
import { formatDay } from '@/lib/dates';
import { isOverdue } from '@/lib/tasks';
import { changeStatus } from './scorePrompt';
import { PRIORITY_COLOR } from './priority';
import type { CourseInfo } from './useTasks';

const STATUSES = ['todo', 'doing', 'done'] as const;

// Dropping on a column wins over the nearest card, so an empty column still takes drops.
const collide: CollisionDetection = (args) => {
  const within = pointerWithin(args);
  return within.length ? within : closestCorners(args);
};

function CardBody({ task, course }: { task: Task; course?: CourseInfo }) {
  const overdue = isOverdue(task, new Date());
  return (
    <>
      <span className={cx('font-bold', task.status === 'done' && 'text-muted line-through')}>
        {task.title}
      </span>
      <span className="flex flex-wrap gap-1.5">
        {course && <Chip color={course.color}>{course.emoji}</Chip>}
        {task.dueDate && (
          <Chip color={overdue ? 'coral' : undefined}>{formatDay(task.dueDate)}</Chip>
        )}
        <Chip color={PRIORITY_COLOR[task.priority]}>{t.tasks.priorities[task.priority]}</Chip>
      </span>
    </>
  );
}

function SortableCard({
  task,
  course,
  onOpen,
}: {
  task: Task;
  course?: CourseInfo;
  onOpen: () => void;
}) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: task.id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cx(
        'flex items-start gap-1 rounded-2xl border-2 border-line bg-card p-2 shadow-[2px_2px_0_0_var(--color-line)]',
        isDragging && 'opacity-40',
      )}
    >
      <button
        type="button"
        aria-label={`Geser ${task.title}`}
        {...attributes}
        {...listeners}
        style={{ touchAction: 'none' }}
        className="grid size-9 shrink-0 cursor-grab place-items-center rounded-full hover:bg-grape/25"
      >
        <GripVertical className="size-5" aria-hidden />
      </button>
      <button type="button" onClick={onOpen} className="grid min-w-0 flex-1 gap-1.5 py-1 text-left">
        <CardBody task={task} course={course} />
      </button>
    </li>
  );
}

function Column({
  status,
  tasks,
  courses,
  onOpen,
}: {
  status: Task['status'];
  tasks: Task[];
  courses: Record<string, CourseInfo>;
  onOpen: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status}` });
  return (
    <section
      ref={setNodeRef}
      aria-label={t.tasks.columns[status]}
      className={cx(
        'grid content-start gap-3 rounded-card border-2 border-line p-3 transition-colors',
        isOver ? 'bg-sunshine/40' : 'bg-card/70',
      )}
    >
      <h3 className="flex items-center gap-2 font-heading text-lg">
        {t.tasks.columns[status]} <Chip>{tasks.length}</Chip>
      </h3>
      <SortableContext items={tasks.map((x) => x.id)} strategy={verticalListSortingStrategy}>
        <ul className="grid min-h-16 content-start gap-2">
          {tasks.map((task) => (
            <SortableCard
              key={task.id}
              task={task}
              course={task.courseId ? courses[task.courseId] : undefined}
              onOpen={() => onOpen(task.id)}
            />
          ))}
        </ul>
      </SortableContext>
    </section>
  );
}

/** Three columns; drag a card (by its handle, or with the keyboard) to move it. */
export function BoardView({
  tasks,
  courses,
  onOpen,
}: {
  tasks: Task[];
  courses: Record<string, CourseInfo>;
  onOpen: (id: string) => void;
}) {
  const [active, setActive] = useState<Task | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const column = (status: Task['status']) => tasks.filter((x) => x.status === status);

  const drop = (e: DragEndEvent) => {
    setActive(null);
    const moving = tasks.find((x) => x.id === e.active.id);
    const over = e.over ? String(e.over.id) : null;
    if (!moving || !over) return;
    if (over.startsWith('col:')) {
      const status = over.slice(4) as Task['status'];
      void changeStatus(moving, status, column(status).filter((x) => x.id !== moving.id).length);
      return;
    }
    const target = tasks.find((x) => x.id === over);
    if (!target || target.id === moving.id) return;
    const others = column(target.status).filter((x) => x.id !== moving.id);
    const movingAbove =
      moving.status === target.status &&
      column(target.status).findIndex((x) => x.id === moving.id) <
        column(target.status).findIndex((x) => x.id === target.id);
    void changeStatus(
      moving,
      target.status,
      others.findIndex((x) => x.id === target.id) + (movingAbove ? 1 : 0),
    );
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collide}
      onDragStart={(e) => setActive(tasks.find((x) => x.id === e.active.id) ?? null)}
      onDragEnd={drop}
      onDragCancel={() => setActive(null)}
    >
      <div className="grid auto-cols-[85%] grid-flow-col gap-3 overflow-x-auto sm:auto-cols-auto sm:grid-flow-row sm:grid-cols-3">
        {STATUSES.map((s) => (
          <Column key={s} status={s} tasks={column(s)} courses={courses} onOpen={onOpen} />
        ))}
      </div>
      <DragOverlay>
        {active && (
          <div className="grid gap-1.5 rounded-2xl border-2 border-line bg-card p-3 shadow-[4px_4px_0_0_var(--color-line)]">
            <CardBody
              task={active}
              course={active.courseId ? courses[active.courseId] : undefined}
            />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
