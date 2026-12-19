import { Card } from '@/components/ui/Card';
import { t } from '@/copy/id';
import { GpaStat } from '@/features/semesters/GpaStat';
import type { GpaResult } from '@/lib/grading';

/** Tiny line of the IPS across semesters (0-4), only drawn from two semesters on. */
function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const w = 160;
  const h = 44;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - (v / 4) * h}`);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden className="overflow-visible">
      <polyline
        points={pts.join(' ')}
        fill="none"
        stroke="var(--color-grape)"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IpsHeroCard({
  semesterName,
  ips,
  ipk,
  history,
}: {
  semesterName: string;
  ips: GpaResult;
  ipk: GpaResult;
  /** Projected IPS of every semester, oldest first. */
  history: number[];
}) {
  return (
    <Card className="flex flex-wrap items-end gap-x-10 gap-y-4 bg-grape/25">
      <div className="grid gap-1">
        <GpaStat label={t.gpa.ipsProjected} value={ips.projected.value} big />
        <span className="text-sm text-muted">{semesterName}</span>
      </div>
      <GpaStat label={t.gpa.ipkProjected} value={ipk.projected.value} />
      <div className="sm:ml-auto">
        <Sparkline values={history} />
      </div>
    </Card>
  );
}
