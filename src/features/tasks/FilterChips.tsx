import type { RefObject } from 'react';
import { inputClass } from '@/components/ui/Field';
import { t } from '@/copy/id';
import { cx } from '@/lib/cx';
import type { TaskFilter } from '@/lib/tasks';
import type { CourseInfo } from './useTasks';

const WHEN = ['hariIni', 'mingguIni', 'terlambat'] as const;

const chip = (on: boolean) =>
  cx(
    'rounded-full border-2 border-line px-4 py-1 font-heading text-sm',
    on
      ? 'bg-sunshine text-ink shadow-[2px_2px_0_0_var(--color-line)]'
      : 'bg-card text-fg hover:bg-grape/20',
  );

export function FilterChips({
  filter,
  onChange,
  courses,
  tags,
  searchRef,
}: {
  filter: TaskFilter;
  onChange: (f: TaskFilter) => void;
  courses: CourseInfo[];
  tags: string[];
  searchRef: RefObject<HTMLInputElement | null>;
}) {
  return (
    <div
      role="group"
      aria-label={t.tasks.filters.label}
      className="flex flex-wrap items-center gap-2"
    >
      {WHEN.map((w) => (
        <button
          key={w}
          type="button"
          aria-pressed={filter.when === w}
          onClick={() => onChange({ ...filter, when: filter.when === w ? undefined : w })}
          className={chip(filter.when === w)}
        >
          {t.tasks.filters[w]}
        </button>
      ))}
      {tags.map((tag) => (
        <button
          key={tag}
          type="button"
          aria-pressed={filter.tag === tag}
          onClick={() => onChange({ ...filter, tag: filter.tag === tag ? undefined : tag })}
          className={chip(filter.tag === tag)}
        >
          #{tag}
        </button>
      ))}
      {courses.length > 0 && (
        <select
          aria-label={t.tasks.filters.course}
          value={filter.courseId ?? ''}
          onChange={(e) => onChange({ ...filter, courseId: e.target.value || undefined })}
          className={cx(inputClass, 'w-auto rounded-full py-1 text-sm')}
        >
          <option value="">{t.tasks.filters.anyCourse}</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.emoji} {c.name}
            </option>
          ))}
        </select>
      )}
      <input
        ref={searchRef}
        aria-label={t.tasks.filters.search}
        placeholder={t.tasks.filters.searchPlaceholder}
        value={filter.search ?? ''}
        onChange={(e) => onChange({ ...filter, search: e.target.value || undefined })}
        className={cx(inputClass, 'w-44 rounded-full py-1 text-sm')}
      />
    </div>
  );
}
