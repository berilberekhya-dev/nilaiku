import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { EditableText } from '@/components/ui/EditableText';
import { Field, inputClass } from '@/components/ui/Field';
import { Slider } from '@/components/ui/Slider';
import { undoToast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';
import { db } from '@/db/db';
import { deleteTask, restore, updateTask } from '@/db/repo';
import type { Task } from '@/db/types';
import { formatDay } from '@/lib/dates';
import { taskProgress } from '@/lib/tasks';
import { changeStatus } from './scorePrompt';
import { SubtaskList } from './SubtaskList';
import type { CourseInfo } from './useTasks';

const parseTags = (text: string) => [
  ...new Set(
    text
      .split(',')
      .map((s) => s.trim().replace(/^#/, '').toLowerCase())
      .filter(Boolean),
  ),
];

function Body({
  task,
  courses,
  onClose,
}: {
  task: Task;
  courses: CourseInfo[];
  onClose: () => void;
}) {
  const [tags, setTags] = useState(task.tags.join(', '));
  const [notes, setNotes] = useState(task.notes);
  const [preview, setPreview] = useState(false);
  const [manual, setManual] = useState(task.progress);
  const course = courses.find((c) => c.id === task.courseId);
  const set = (changes: Parameters<typeof updateTask>[1]) => updateTask(task.id, changes);
  const remove = async () => {
    const deleted = await deleteTask(task.id);
    onClose();
    undoToast(t.tasks.panel.deleted, () => restore(deleted));
  };
  const p = t.tasks.panel;
  return (
    <div className="grid gap-4">
      <EditableText
        as="h3"
        value={task.title}
        label={p.titleLabel}
        onCommit={(title) => set({ title })}
        className="font-heading text-2xl"
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={p.status}>
          <select
            value={task.status}
            onChange={(e) => void changeStatus(task, e.target.value as Task['status'])}
            className={inputClass}
          >
            {(['todo', 'doing', 'done'] as const).map((s) => (
              <option key={s} value={s}>
                {t.tasks.columns[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={p.priority}>
          <select
            value={task.priority}
            onChange={(e) => void set({ priority: e.target.value as Task['priority'] })}
            className={inputClass}
          >
            {(['rendah', 'sedang', 'tinggi'] as const).map((v) => (
              <option key={v} value={v}>
                {t.tasks.priorities[v]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={p.due}>
          <input
            type="date"
            value={task.dueDate ?? ''}
            onChange={(e) => void set({ dueDate: e.target.value || undefined })}
            className={inputClass}
          />
        </Field>
        <Field label={p.course}>
          <select
            value={task.courseId ?? ''}
            onChange={(e) => void set({ courseId: e.target.value || undefined, itemId: undefined })}
            className={inputClass}
          >
            <option value="">{p.noCourse}</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji} {c.name}
              </option>
            ))}
          </select>
        </Field>
        {course && (
          <Field label={p.item}>
            <select
              value={task.itemId ?? ''}
              onChange={(e) => void set({ itemId: e.target.value || undefined })}
              className={inputClass}
            >
              <option value="">{p.noItem}</option>
              {course.items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label={p.tags}>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            onBlur={() => void set({ tags: parseTags(tags) })}
            className={inputClass}
          />
        </Field>
      </div>

      <section className="grid gap-2">
        <h4 className="font-heading text-lg">{p.subtasks}</h4>
        <SubtaskList task={task} />
      </section>

      <section className="grid gap-2">
        <h4 className="font-heading text-lg">{p.progress}</h4>
        <div
          role="progressbar"
          aria-label={p.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={taskProgress(task)}
          className="h-3 overflow-hidden rounded-full border-2 border-line bg-card"
        >
          <div className="h-full bg-mint" style={{ width: `${taskProgress(task)}%` }} />
        </div>
        {task.progressMode === 'manual' ? (
          <Slider
            value={manual}
            onChange={setManual}
            onCommit={(v) => void set({ progress: v })}
            max={100}
            step={5}
            label={p.progress}
          />
        ) : null}
        <Button
          size="sm"
          variant="secondary"
          className="justify-self-start"
          onClick={() =>
            void set({ progressMode: task.progressMode === 'auto' ? 'manual' : 'auto' })
          }
        >
          {task.progressMode === 'auto' ? p.manual : p.auto}
        </Button>
      </section>

      <section className="grid gap-2">
        <div className="flex items-center justify-between">
          <h4 className="font-heading text-lg">{p.notes}</h4>
          <Button size="sm" variant="ghost" onClick={() => setPreview((v) => !v)}>
            {preview ? p.edit : p.preview}
          </Button>
        </div>
        {preview ? (
          <div className="grid gap-2 rounded-2xl border-2 border-line/25 p-3 [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5">
            <ReactMarkdown>{notes}</ReactMarkdown>
          </div>
        ) : (
          <>
            <textarea
              value={notes}
              aria-label={p.notes}
              rows={4}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => void set({ notes })}
              className={inputClass}
            />
            <p className="text-sm text-muted">{p.notesHint}</p>
          </>
        )}
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-line/20 pt-3 text-sm text-muted">
        <span>
          {p.created(formatDay(task.updatedAt.slice(0, 10)))}
          {task.completedAt && ` · ${p.completed(formatDay(task.completedAt.slice(0, 10)))}`}
        </span>
        <Button variant="danger" size="sm" onClick={remove}>
          {p.delete}
        </Button>
      </footer>
    </div>
  );
}

/** Right sheet on a laptop, bottom sheet on a phone. */
export function TaskPanel({
  taskId,
  courses,
  onClose,
}: {
  taskId: string | null;
  courses: CourseInfo[];
  onClose: () => void;
}) {
  const task = useLiveQuery(
    async () => (taskId ? await db.tasks.get(taskId) : undefined),
    [taskId],
  );
  return (
    <Dialog open={taskId !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={t.tasks.panel.title} side>
        {task && task.deletedAt === null && (
          <Body key={task.id} task={task} courses={courses} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}
