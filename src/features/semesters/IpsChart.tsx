import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { t } from '@/copy/id';
import { formatGpa } from '@/lib/numbers';

export interface IpsPoint {
  name: string;
  aktual: number | null;
  proyeksi: number | null;
}

/** Line chart of IPS per semester. Loaded lazily, only shown from two semesters on. */
export default function IpsChart({ points }: { points: IpsPoint[] }) {
  const label = t.gpa.chartLabel(
    points.map((p) => `${p.name} ${formatGpa(p.proyeksi)}`).join(', '),
  );
  return (
    <div role="img" aria-label={label} className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
          <CartesianGrid strokeDasharray="4 6" stroke="var(--color-line)" opacity={0.25} />
          <XAxis dataKey="name" tick={{ fill: 'var(--color-fg)', fontSize: 12 }} />
          <YAxis
            domain={[0, 4]}
            ticks={[0, 1, 2, 3, 4]}
            tick={{ fill: 'var(--color-fg)', fontSize: 12 }}
          />
          <Tooltip formatter={(v) => formatGpa(typeof v === 'number' ? v : null)} />
          <Line
            type="monotone"
            dataKey="proyeksi"
            name={t.gpa.projectedLine}
            stroke="var(--color-grape)"
            strokeWidth={3}
            dot={{ r: 5 }}
            connectNulls
          />
          <Line
            type="monotone"
            dataKey="aktual"
            name={t.gpa.actualLine}
            stroke="var(--color-mint)"
            strokeWidth={3}
            dot={{ r: 5 }}
            connectNulls
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
