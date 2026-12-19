import { Card } from '@/components/ui/Card';
import { t } from '@/copy/id';
import {
  courseGrade,
  type GpaResult,
  type GradingSettings,
  type SemesterTree,
} from '@/lib/grading';
import { formatNumber } from '@/lib/numbers';

/** Course, SKS, letter, points and points x SKS, with the totals the IPS is computed from. */
export function IpsTable({
  semester,
  gpa,
  settings,
}: {
  semester: SemesterTree;
  gpa: GpaResult;
  settings: GradingSettings;
}) {
  const head = t.gpa.table;
  return (
    // focusable so the keyboard can scroll the table sideways on a narrow screen
    <Card
      className="grid gap-3 overflow-x-auto"
      role="region"
      aria-label={head.heading}
      tabIndex={0}
    >
      <h2 className="font-heading text-xl">{head.heading}</h2>
      <table className="w-full min-w-[28rem] text-left">
        <thead className="text-sm text-muted">
          <tr>
            <th className="py-1 font-normal">{head.course}</th>
            <th className="py-1 text-right font-normal">{head.sks}</th>
            <th className="py-1 text-right font-normal">{head.letter}</th>
            <th className="py-1 text-right font-normal">{head.points}</th>
            <th className="py-1 text-right font-normal">{head.pointsSks}</th>
          </tr>
        </thead>
        <tbody>
          {semester.courses.map((c) => {
            const g = courseGrade(c, settings);
            return (
              <tr key={c.id} className="border-t-2 border-line/15">
                <td className="py-2 font-bold">{c.name}</td>
                <td className="py-2 text-right tabular-nums">{c.sks}</td>
                <td className="py-2 text-right font-heading">{g.letter}</td>
                <td className="py-2 text-right tabular-nums">{formatNumber(g.points)}</td>
                <td className="py-2 text-right tabular-nums">{formatNumber(g.points * c.sks)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-line font-bold">
            <th className="py-2">{head.total}</th>
            <td className="py-2 text-right tabular-nums">{gpa.projected.sks}</td>
            <td />
            <td />
            <td className="py-2 text-right tabular-nums">{formatNumber(gpa.projected.points)}</td>
          </tr>
        </tfoot>
      </table>
    </Card>
  );
}
