import { Pencil } from 'lucide-react';
import { useRef, useState, type ElementType } from 'react';
import { t } from '@/copy/id';
import { cx } from '@/lib/cx';

/**
 * Text with a pencil button. Click turns it into an input; Enter or blur saves, Escape goes back.
 * `as` lets the text itself be a heading, so the heading name stays the text.
 */
export function EditableText({
  value,
  onCommit,
  label,
  className,
  as: Tag = 'span',
}: {
  value: string;
  onCommit: (value: string) => void;
  label: string;
  className?: string;
  as?: ElementType;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);

  if (draft === null) {
    return (
      <span className="flex items-center gap-2">
        <Tag className={className}>{value}</Tag>
        <button
          type="button"
          onClick={() => {
            cancelled.current = false;
            setDraft(value);
          }}
          aria-label={`${t.common.edit} ${label}`}
          className="grid size-9 shrink-0 place-items-center rounded-full opacity-60 hover:bg-grape/25 hover:opacity-100"
        >
          <Pencil className="size-5" aria-hidden />
        </button>
      </span>
    );
  }

  const finish = () => {
    const next = draft.trim();
    if (!cancelled.current && next && next !== value) onCommit(next);
    setDraft(null);
  };
  return (
    <input
      autoFocus
      value={draft}
      aria-label={label}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={finish}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          cancelled.current = true;
          e.currentTarget.blur();
        }
      }}
      className={cx('w-full rounded-2xl border-2 border-line bg-card px-3 py-1 text-fg', className)}
    />
  );
}
