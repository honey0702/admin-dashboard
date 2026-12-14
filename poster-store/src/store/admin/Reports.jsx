/** Sales, product, category and customer reports for a date range, exportable as CSV or PDF. */
import { useState } from 'react';
import { inr } from '../../lib/utils';
import { useStore } from '../lib/db';
import { dayKey } from '../lib/pricing';
import { AdminHead } from './AdminApp';
import { ExportButtons, Stat, Table, Tabs } from './kit';

const RANGES = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months']];

export default function Reports() {
  const s = useStore();
  const [range, setRange] = useState('30');
  const [tab, setTab] = useState('sales');
  const since = new Date(Date.now() - Number(range) * 864e5);
  const orders = s.orders.filter((o) => new Date(o.createdAt) >= since);
  const valid = orders.filter((o) => o.status !== 'cancelled');
  const revenue = valid.reduce((a, o) => a + o.total, 0);
  const discounts = valid.reduce((a, o) => a + (o.discount || 0), 0);
  const label = RANGES.find(([id]) => id === range)[1];

  const byDay = new Map();
  valid.forEach((o) => { const k = dayKey(new Date(o.createdAt)); const d = byDay.get(k) || { orders: 0, units: 0, revenue: 0 }; d.orders += 1; d.units += o.items.reduce((a, i) => a + i.qty, 0); d.revenue += o.total; byDay.set(k, d); });
  const sales = [...byDay].sort((a, b) => b[0].localeCompare(a[0])).map(([day, d]) => [day, d.orders, d.units, d.revenue]);

  const byProduct = new Map();
  valid.forEach((o) => o.items.forEach((i) => { const d = byProduct.get(i.productId) || { name: i.name, units: 0, revenue: 0 }; d.units += i.qty; d.revenue += i.qty * i.unit; byProduct.set(i.productId, d); }));
  const products = [...byProduct.values()].sort((a, b) => b.revenue - a.revenue).map((d) => [d.name, d.units, d.revenue]);

  const byCat = new Map();
  valid.forEach((o) => o.items.forEach((i) => { const cat = s.categories.find((c) => c.id === s.products.find((p) => p.id === i.productId)?.category)?.name || 'Other'; const d = byCat.get(cat) || { units: 0, revenue: 0 }; d.units += i.qty; d.revenue += i.qty * i.unit; byCat.set(cat, d); }));
  const categories = [...byCat].sort((a, b) => b[1].revenue - a[1].revenue).map(([name, d]) => [name, d.units, d.revenue, revenue ? `${Math.round((d.revenue / revenue) * 100)}%` : '0%']);

  const byCustomer = new Map();
  valid.forEach((o) => { const k = o.contact.email; const d = byCustomer.get(k) || { name: o.contact.name, orders: 0, revenue: 0 }; d.orders += 1; d.revenue += o.total; byCustomer.set(k, d); });
  const customers = [...byCustomer].sort((a, b) => b[1].revenue - a[1].revenue).map(([email, d]) => [d.name, email, d.orders, d.revenue]);

  const sets = {
    sales: { head: ['Date', 'Orders', 'Units', 'Revenue (₹)'], rows: sales, money: [3] },
    products: { head: ['Poster', 'Units', 'Revenue (₹)'], rows: products, money: [2] },
    categories: { head: ['Category', 'Units', 'Revenue (₹)', 'Share'], rows: categories, money: [2] },
    customers: { head: ['Customer', 'Email', 'Orders', 'Revenue (₹)'], rows: customers, money: [3] },
  };
  const cur = sets[tab];
  const title = `${tab[0].toUpperCase()}${tab.slice(1)} report`;

  return (
    <>
      <AdminHead title="Reports" sub="Calculated from the orders in this browser. Cancelled orders are excluded.">
        <select className="field !h-10 !w-44" value={range} onChange={(e) => setRange(e.target.value)} aria-label="Date range">{RANGES.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select>
      </AdminHead>
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Revenue" value={inr(revenue)} note={label} />
        <Stat label="Orders" value={valid.length} note={`${orders.length - valid.length} cancelled`} />
        <Stat label="Average order" value={inr(valid.length ? Math.round(revenue / valid.length) : 0)} />
        <Stat label="Discounts given" value={inr(discounts)} />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Tabs value={tab} onChange={setTab} tabs={[['sales', 'Sales by day'], ['products', 'Products'], ['categories', 'Categories'], ['customers', 'Customers']]} />
        <div className="mb-5 flex gap-2"><ExportButtons name={`${tab}-report`} title={title} note={`${label}.`} headers={cur.head} rows={cur.rows} /></div>
      </div>
      <Table head={cur.head} empty="No orders in this period" rows={cur.rows.map((r, n) => ({ key: n, cells: r.map((c, i) => (cur.money.includes(i) ? <strong className="tnum text-ink">{inr(c)}</strong> : <span className="tnum">{c}</span>)) }))} />
    </>
  );
}
