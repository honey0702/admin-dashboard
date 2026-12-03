import { useMemo } from 'react';
import { num } from '../lib/utils';
import { useApp } from '../context/AppContext';
import { salesInRange, topDesigns } from '../lib/finance';
import { subDays, startOfDay } from '../lib/dates';

/**
  * Best sellers by units sold within the overview's selected reporting range.
  */
export function BestSellers({ days = 30 }) {
  const { state } = useApp();

  const top = useMemo(() => {
    const now = new Date();
    const from = subDays(startOfDay(now), days - 1);
    return topDesigns(state.designs, salesInRange(state.sales, from, now), 5);
  }, [state.designs, state.sales, days]);
  const maxTop = Math.max(1, ...top.map((x) => x.posters));

  return (
    <section className="card p-5 sm:p-5" aria-label="Best selling designs">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[1.05rem] font-bold tracking-[-0.02em] text-ink">Top 5 designs</h2>
        <span className="text-[0.64rem] font-semibold text-faint">{days === 1 ? 'Today' : `Last ${days} days`}</span>
      </div>
      <ol className="mt-3 space-y-3">
        {top.map((d, i) => (
          <li key={d.id} className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary-soft font-mono text-[0.68rem] font-bold text-primary-ink">{String(i + 1).padStart(2, '0')}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[0.75rem] font-medium text-ink">{d.name}</span>
                <span className="tnum shrink-0 text-[0.72rem] font-bold text-ink">{num(d.posters)}</span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[0.61rem] text-muted">{d.id}</p>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-primary transition-all duration-150" style={{ width: `${(d.posters / maxTop) * 100}%` }} /></div>
            </div>
          </li>
        ))}
        {top.length === 0 && <p className="py-6 text-center text-[0.8rem] text-muted">No sales in this window yet.</p>}
      </ol>
    </section>
  );
}
