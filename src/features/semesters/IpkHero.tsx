import { Card } from '@/components/ui/Card';
import { t } from '@/copy/id';
import type { GpaResult } from '@/lib/grading';
import { GpaStat } from './GpaStat';

export function IpkHero({ ipk }: { ipk: GpaResult }) {
  return (
    <Card className="flex flex-wrap items-center gap-x-10 gap-y-4 bg-grape/25">
      <GpaStat label={t.gpa.ipkActual} value={ipk.actual.value} big />
      <GpaStat label={t.gpa.ipkProjected} value={ipk.projected.value} big />
      <span className="font-heading text-lg text-muted sm:ml-auto">
        {t.gpa.totalSks(ipk.projected.sks)}
      </span>
    </Card>
  );
}
