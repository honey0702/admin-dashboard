import { useMemo } from 'react';
import { num } from '../lib/utils';
import { useApp } from '../context/AppContext';
import { salesInRange, topDesigns } from '../lib/finance';
import { subDays, startOfDay } from '../lib/dates';
import { ProgressBar, Stagger, StaggerItem } from './ui/motion';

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
    <section className="card p-6" aria-label="Best selling designs">
      <div className="flex items-center justify-between gap-2">
        <h2 className="t-section text-ink">Top 5 designs</h2>
        <span className="t-label text-faint">{days === 1 ? 'Today' : `Last ${days} days`}</span>
      </div>
      <Stagger as="ol" className="mt-5 space-y-4" delay={0.1}>
        {top.map((d, i) => (
          <StaggerItem as="li" key={d.id} className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-primary-soft font-mono text-[0.72rem] font-bold text-primary-ink">{String(i + 1).padStart(2, '0')}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[var(--type-caption)] font-medium text-ink">{d.name}</span>
                <span className="tnum shrink-0 text-[var(--type-caption)] font-bold text-ink">{num(d.posters)}</span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[0.7rem] text-muted">{d.id}</p>
              <ProgressBar value={(d.posters / maxTop) * 100} className="mt-1.5 bg-line" delay={0.25 + i * 0.05} />
            </div>
          </StaggerItem>
        ))}
        {top.length === 0 && <p className="py-6 text-center text-[var(--type-caption)] text-muted">No sales in this window yet.</p>}
      </Stagger>
    </section>
  );
}
