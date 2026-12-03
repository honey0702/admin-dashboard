import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { num } from '../lib/utils';
import { useApp } from '../context/AppContext';
import { inventoryView } from '../lib/finance';

export function LowStock() {
  const { state } = useApp();
  const navigate = useNavigate();
  const threshold = state.settings.lowStockThreshold;
  const inventory = useMemo(() => inventoryView(state.designs, state.sales).filter((design) => !design.archived), [state.designs, state.sales]);
  const low = inventory.filter((design) => design.remaining <= threshold).sort((a, b) => a.remaining - b.remaining);
  const shown = low.slice(0, 5);

  return (
    <section className="card p-5" aria-label="Low stock designs">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[1.05rem] font-bold tracking-[-0.02em] text-ink">Low stock</h2>
        <button onClick={() => navigate('/inventory')} className="inline-flex items-center gap-1 text-[0.72rem] font-medium text-ink-2 hover:text-brass">
          View all <ArrowRight size={13} strokeWidth={1.5} />
        </button>
      </div>
      {shown.length === 0 ? (
        <p className="mt-4 text-[0.78rem] text-muted">All active designs are above the stock threshold.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {shown.map((design) => (
            <li key={design.id} className="flex items-center gap-3 py-2.5 first:pt-1 last:pb-0">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-warning" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.78rem] font-medium text-ink">{design.name}</span>
                <span className="mt-0.5 block font-mono text-[0.64rem] text-muted">{design.id}</span>
              </span>
              <span className="shrink-0 text-[0.72rem] text-ink-2">
                {design.remaining === 0 ? 'Out' : `${num(design.remaining)} left`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
