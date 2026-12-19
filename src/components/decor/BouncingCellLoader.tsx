import { t } from '@/copy/id';

/** Loading state: a bouncing cell, never a spinner. */
export function BouncingCellLoader() {
  return (
    <div role="status" className="grid min-h-40 place-items-center">
      <div className="bounce-cell size-12 rounded-full border-2 border-line bg-mint" />
      <span className="sr-only">{t.common.loading}</span>
    </div>
  );
}
