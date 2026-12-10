import { useMemo, useState } from 'react';
import { Boxes, IndianRupee, PiggyBank } from 'lucide-react';
import { KpiCard } from '../components/KpiCard';
import { SalesChart } from '../components/SalesChart';
import { BestSellers } from '../components/BestSellers';
import { LowStock } from '../components/LowStock';
import { BusinessCompanion } from '../components/BusinessCompanion';
import { useApp } from '../context/AppContext';
import { expenseTotal, expensesInRange, inventoryView, salesInRange, totals } from '../lib/finance';
import { startOfDay, subDays } from '../lib/dates';
import { Stagger, StaggerItem } from '../components/ui/motion';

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
    <Stagger className="space-y-8 pb-3">
      <Stagger className="grid grid-cols-1 gap-4 sm:grid-cols-3" aria-label="Business overview" role="region">
        <StaggerItem><KpiCard label="Net revenue" value={current.net} format="inr" delta={deltaPct(current.net, previous.net)} icon={IndianRupee} tone="primary" foot={periodLabel} /></StaggerItem>
        <StaggerItem><KpiCard label="Operating profit" value={operatingProfit} format="inr" delta={deltaPct(operatingProfit, previousOperatingProfit)} icon={PiggyBank} tone={operatingProfit >= 0 ? 'success' : 'danger'} foot={periodLabel} /></StaggerItem>
        <StaggerItem><KpiCard label="Posters in stock" value={posterStock} format="num" icon={Boxes} tone="ink" foot="across active designs" /></StaggerItem>
      </Stagger>

      <BusinessCompanion />

      <StaggerItem as="p" className="t-caption -mt-5 text-ink-2">{current.posters.toLocaleString('en-IN')} posters sold {periodLabel}.</StaggerItem>

      <StaggerItem><SalesChart days={days} onDaysChange={setDays} /></StaggerItem>

      <StaggerItem as="section" className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2" aria-label="Products and stock">
        <BestSellers days={days} />
        <LowStock />
      </StaggerItem>
    </Stagger>
  );
}
