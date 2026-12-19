import type { ReactNode } from 'react';

/** A soft coral card: says what went wrong in plain words and what to do next. */
export function ErrorCard({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div role="alert" className="sticker grid gap-2 rounded-card bg-coral/30 p-4">
      <p className="font-heading text-lg">{title}</p>
      <div className="text-fg">{children}</div>
      {action}
    </div>
  );
}
