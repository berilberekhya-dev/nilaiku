import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { TiltCard } from '@/components/motion/TiltCard';
import { t } from '@/copy/id';
import { reorderCourses } from '@/db/repo';
import type { CourseTree, GradingSettings } from '@/lib/grading';
import { CourseCard } from './CourseCard';

function SortableCourse({ course, settings }: { course: CourseTree; settings: GradingSettings }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: course.id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`relative ${isDragging ? 'z-10 opacity-60' : ''}`}
    >
      <TiltCard>
        <CourseCard course={course} settings={settings} />
      </TiltCard>
      <button
        type="button"
        aria-label={t.courses.drag(course.name)}
        {...attributes}
        {...listeners}
        style={{ touchAction: 'none' }}
        className="absolute right-2 top-2 grid size-9 cursor-grab place-items-center rounded-full hover:bg-grape/25"
      >
        <GripVertical className="size-5" aria-hidden />
      </button>
    </li>
  );
}

/** The courses of a semester as cards; drag one by its handle (or with the keyboard) to reorder. */
export function CourseGrid({
  courses,
  settings,
}: {
  courses: CourseTree[];
  settings: GradingSettings;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const drop = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = courses.findIndex((c) => c.id === e.active.id);
    const to = courses.findIndex((c) => c.id === e.over!.id);
    void reorderCourses(arrayMove(courses, from, to).map((c) => c.id));
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={drop}>
      <SortableContext items={courses.map((c) => c.id)} strategy={rectSortingStrategy}>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <SortableCourse key={c.id} course={c} settings={settings} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
