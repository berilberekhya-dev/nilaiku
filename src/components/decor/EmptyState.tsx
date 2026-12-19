import type { ReactNode } from 'react';
import { LiveSelly } from '@/components/mascot/LiveSelly';

/** Selly, a short message and one clear button. */
export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-3 py-10 text-center">
      <LiveSelly size={112} />
      <h2 className="font-heading text-2xl">{title}</h2>
      <p className="max-w-sm text-muted">{body}</p>
      {action}
    </div>
  );
}
