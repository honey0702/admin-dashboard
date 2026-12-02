import { useMemo, useState } from 'react';
import { Boxes, IndianRupee, PiggyBank } from 'lucide-react';
import { KpiCard } from '../components/KpiCard';
import { SalesChart } from '../components/SalesChart';
import { BestSellers } from '../components/BestSellers';
import { LowStock } from '../components/LowStock';
import { useApp } from '../context/AppContext';
import { expenseTotal, expensesInRange, inventoryView, salesInRange, totals } from '../lib/finance';
import { startOfDay, subDays } from '../lib/dates';

const deltaPct = (current, previous) => {
  if (!previous || Math.abs(previous) < 1e-9) return undefined;
  return ((current - previous) / Math.abs(previous)) * 100;
};

export default function Overview() {
  const { state } = useApp();
  const [days, setDays] = useState(30);
  const { sales, expenses, designs } = state;
  const periodLabel = days === 1 ? 'today' : `last ${days} days`;

  const { current, previous, currentExpenses, previousExpenses } = useMemo(() => {
    const now = new Date();
    const today = startOfDay(now);
    const from = subDays(today, days - 1);
    const previousFrom = subDays(today, days * 2 - 1);
    const previousTo = new Date(from.getTime() - 1);
    return {
      current: totals(salesInRange(sales, from, now)),
      previous: totals(salesInRange(sales, previousFrom, previousTo)),
      currentExpenses: expenseTotal(expensesInRange(expenses, from, now)),
      previousExpenses: expenseTotal(expensesInRange(expenses, previousFrom, previousTo)),
    };
  }, [sales, expenses, days]);

  const operatingProfit = current.grossProfit - currentExpenses;
  const previousOperatingProfit = previous.grossProfit - previousExpenses;
  const posterStock = useMemo(
    () => inventoryView(designs, sales).filter((design) => !design.archived).reduce((sum, design) => sum + design.remaining, 0),
    [designs, sales],
  );

  return (
    <div className="space-y-7 pb-3">
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4" aria-label="Business overview">
        <KpiCard label="Net revenue" value={current.net} format="inr" delta={deltaPct(current.net, previous.net)} icon={IndianRupee} tone="primary" foot={periodLabel} />
        <KpiCard label="Operating profit" value={operatingProfit} format="inr" delta={deltaPct(operatingProfit, previousOperatingProfit)} icon={PiggyBank} tone={operatingProfit >= 0 ? 'success' : 'danger'} foot={periodLabel} />
        <KpiCard label="Posters in stock" value={posterStock} format="num" icon={Boxes} tone="ink" foot="across active designs" />
      </section>

      <p className="-mt-4 text-[0.75rem] text-ink-2">{current.posters.toLocaleString('en-IN')} posters sold {periodLabel}.</p>

      <SalesChart days={days} onDaysChange={setDays} />

      <section className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2" aria-label="Products and stock">
        <BestSellers days={days} />
        <LowStock />
      </section>
    </div>
  );
}
