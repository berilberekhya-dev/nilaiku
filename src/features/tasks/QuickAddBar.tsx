import { useState, type RefObject } from 'react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { inputClass } from '@/components/ui/Field';
import { t } from '@/copy/id';
import { createTask } from '@/db/repo';
import { formatDay } from '@/lib/dates';
import { parseQuickAdd } from '@/lib/quickAdd';

/** One line that becomes a task: "Laporan praktikum kimia besok !tinggi #lab". */
export function QuickAddBar({
  inputRef,
  onDone,
}: {
  inputRef?: RefObject<HTMLInputElement | null>;
  onDone?: () => void;
}) {
  const [text, setText] = useState('');
  const parsed = parseQuickAdd(text, new Date());
  const create = async () => {
    if (!parsed.title) return;
    await createTask({
      title: parsed.title,
      dueDate: parsed.dueDate,
      priority: parsed.priority,
      tags: parsed.tags,
    });
    setText('');
    onDone?.();
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void create();
      }}
      className="grid gap-2"
    >
      <div className="flex gap-2">
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label={t.tasks.quickAdd}
          placeholder={t.tasks.quickAddPlaceholder}
          className={inputClass}
        />
        <Button type="submit" disabled={!parsed.title}>
          {t.tasks.quickAddButton}
        </Button>
      </div>
      {text ? (
        <p className="flex flex-wrap items-center gap-2" aria-live="polite">
          {parsed.dueDate && <Chip color="sky">{formatDay(parsed.dueDate)}</Chip>}
          {parsed.priority && <Chip color="coral">{t.tasks.priorities[parsed.priority]}</Chip>}
          {parsed.tags.map((tag) => (
            <Chip key={tag}>#{tag}</Chip>
          ))}
        </p>
      ) : (
        <p className="text-sm text-muted">{t.tasks.quickAddHint}</p>
      )}
    </form>
  );
}
