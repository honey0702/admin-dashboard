import { useMemo } from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceDot,
} from 'recharts';
import { inr, inrCr } from '../lib/utils';
import { useApp } from '../context/AppContext';
import { dailySeries } from '../lib/finance';
import { Select } from './ui/select';

function ChartTip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  const date = new Date(point.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <div className="rounded-lg border border-line bg-card px-3 py-2 shadow-lift">
      <p className="text-[0.64rem] font-bold uppercase tracking-[0.1em] text-muted">{date}</p>
      <p className="tnum mt-0.5 text-[0.92rem] font-semibold text-ink">{inr(point.revenue)}</p>
    </div>
  );
}

export function SalesChart({ className, days = 30, onDaysChange }) {
  const { state } = useApp();
  const data = useMemo(() => dailySeries(state.sales, days), [state.sales, days]);
  const peak = data.reduce((top, point) => point.revenue > (top?.revenue ?? -Infinity) ? point : top, null);

  return (
    <section className={`card flex flex-col p-5 sm:p-6 ${className || ''}`} aria-label="Sales trend">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[1.05rem] font-bold tracking-[-0.02em] text-ink">Sales trend</h2>
          <p className="mt-1 text-[0.8rem] text-muted">
            <span className="tnum font-semibold text-ink">{inr(data.reduce((sum, point) => sum + point.revenue, 0))}</span> net revenue in this period
          </p>
        </div>
        <Select className="w-32" value={days} onChange={(event) => onDaysChange?.(Number(event.target.value))} aria-label="Sales period">
          <option value={1}>Today</option>
          <option value={7}>7 days</option>
          <option value={30}>30 days</option>
          <option value={90}>90 days</option>
          <option value={365}>1 year</option>
        </Select>
      </div>

      <div className="mt-4 h-[250px] w-full sm:h-[290px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 14, right: 18, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="0" stroke="var(--studio-border)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={28} tick={{ fontSize: 11, fill: 'var(--color-faint)' }} dy={8} />
            <YAxis width={46} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--color-faint)' }} tickFormatter={inrCr} tickCount={3} />
            <Tooltip content={<ChartTip />} cursor={{ stroke: 'var(--color-brass)', strokeOpacity: 0.28, strokeDasharray: '4 4' }} />
            {peak && <ReferenceDot x={peak.label} y={peak.revenue} r={3} fill="var(--studio-brass)" stroke="var(--studio-card)" strokeWidth={1.5} label={{ value: inr(peak.revenue), position: 'top', fill: 'var(--color-ink-2)', fontSize: 11 }} />}
            <Line
              type="monotone"
              dataKey="revenue"
              name="Net revenue"
              stroke="var(--studio-action)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3.5, strokeWidth: 1, fill: 'var(--studio-brass)', stroke: 'var(--studio-card)' }}
              animationDuration={150}
              animationEasing="ease-out"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
