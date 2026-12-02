import { useNavigate } from 'react-router-dom';
import { Banknote, Smartphone, CreditCard, ArrowRight, ReceiptText } from 'lucide-react';
import { inr, formatTime } from '../lib/utils';
import { useApp } from '../context/AppContext';
import { EmptyState } from './ui/empty-state';

const PAYMENT_ICON = { Cash: Banknote, UPI: Smartphone, Other: CreditCard, Card: CreditCard, Bank: CreditCard };

export function RecentSales() {
  const { state } = useApp();
  const navigate = useNavigate();
  const recent = [...state.sales]
    .filter((sale) => sale.status === 'completed')
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  return (
    <section className="card p-5 sm:p-5" aria-label="Recent transactions">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[0.94rem] font-semibold tracking-tight text-ink">Recent sales</h2>
        <button onClick={() => navigate('/sales')} className="group inline-flex items-center gap-1 text-[0.72rem] font-semibold text-primary transition-colors hover:text-primary-2">
          View all <ArrowRight size={13} strokeWidth={2.4} className="transition-transform duration-150 group-hover:translate-x-0.5" />
        </button>
      </div>

      <div className="mt-3 divide-y divide-line">
        {recent.length === 0 ? (
          <EmptyState icon={ReceiptText} title="No sales yet" sub="Completed sales will appear here." />
        ) : recent.map((sale) => {
          const posters = sale.lines.reduce((sum, line) => sum + line.qty, 0);
          const productNames = sale.lines.slice(0, 2).map((line) => line.name || line.designId).join(', ');
          const PayIcon = PAYMENT_ICON[sale.payment] || Banknote;
          return (
            <button key={sale.id} onClick={() => navigate('/sales', { state: { openId: sale.id } })}
              className="flex w-full items-center gap-3 py-3 text-left transition-colors first:pt-1 last:pb-1 hover:bg-paper/70">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary"><PayIcon size={16} strokeWidth={1.9} /></span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-mono text-[0.66rem] font-semibold text-primary-ink">{sale.id}</span>
                  <span className="text-[0.68rem] text-muted">{posters} poster{posters === 1 ? '' : 's'}</span>
                </span>
                <span className="mt-0.5 block truncate text-[0.75rem] font-medium text-ink">{productNames}{sale.lines.length > 2 ? ` +${sale.lines.length - 2} more` : ''}</span>
                <span className="mt-0.5 block text-[0.65rem] text-faint">{formatTime(sale.date)} · {sale.payment}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="tnum block text-[0.8rem] font-semibold text-ink">{inr(sale.net)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
