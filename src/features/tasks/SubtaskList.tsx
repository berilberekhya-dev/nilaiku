import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { inputClass } from '@/components/ui/Field';
import { t } from '@/copy/id';
import { addSubtask, updateTask } from '@/db/repo';
import type { Task } from '@/db/types';
import { cx } from '@/lib/cx';

export function SubtaskList({ task }: { task: Task }) {
  const [text, setText] = useState('');
  const save = (subtasks: Task['subtasks']) => updateTask(task.id, { subtasks });
  const add = async () => {
    const title = text.trim();
    if (!title) return;
    setText(''); // at once: what she types next must not be wiped when this save finishes
    await addSubtask(task.id, title);
  };
  return (
    <div className="grid gap-2">
      <ul className="grid gap-1">
        {task.subtasks.map((s) => (
          <li key={s.id} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={s.done}
              aria-label={t.tasks.panel.tickSubtask(s.title)}
              onChange={() =>
                save(task.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))
              }
              className="size-5 shrink-0 accent-grape"
            />
            <span className={cx('flex-1', s.done && 'text-muted line-through')}>{s.title}</span>
            <button
              type="button"
              aria-label={t.tasks.panel.removeSubtask(s.title)}
              onClick={() => save(task.subtasks.filter((x) => x.id !== s.id))}
              className="grid size-9 place-items-center rounded-full hover:bg-coral/30"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
        className="flex gap-2"
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label={t.tasks.panel.addSubtask}
          placeholder={t.tasks.panel.subtaskPlaceholder}
          className={inputClass}
        />
        <Button type="submit" variant="secondary" disabled={!text.trim()}>
          {t.tasks.panel.addSubtask}
        </Button>
      </form>
    </div>
  );
}
