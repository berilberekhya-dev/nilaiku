import type { ReactNode } from 'react';

/** Class names for text inputs, selects and textareas. */
export const inputClass =
  'w-full rounded-2xl border-2 border-line bg-card px-4 py-2.5 text-fg placeholder:text-muted';

export const errorClass = 'rounded-xl bg-coral/30 px-3 py-1 text-sm text-fg';

/** Label above a control, with an optional hint and a soft error. The label wraps the control. */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1.5">
      <span className="font-heading text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="text-sm text-muted">{hint}</span>}
      {error && (
        <span role="alert" className={errorClass}>
          {error}
        </span>
      )}
    </label>
  );
}
