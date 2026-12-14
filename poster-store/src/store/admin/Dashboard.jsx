import { Link } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Clock, IndianRupee, Package, Receipt, ShoppingCart, Users } from 'lucide-react';
import { CountUp } from '../../components/ui/motion';
import { formatDate, formatDateTime, inr, inrCr, num } from '../../lib/utils';
import { useStore } from '../lib/db';
import { dayKey } from '../lib/pricing';
import { StatusBadge } from '../components/order';
import { Poster } from '../components/ui';
import { AdminHead } from './AdminApp';

function Tip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="panel px-3 py-2 shadow-lift">
      <p className="t-caption text-muted">{p.title}</p>
      <p className="tnum font-bold">{inr(p.revenue)}</p>
      <p className="t-caption text-muted">{p.orders} {p.orders === 1 ? 'order' : 'orders'}</p>
    </div>
  );
}

const axis = { tickLine: false, axisLine: false, tick: { fontSize: 11, fill: 'var(--studio-muted)' } };

function ChartCard({ title, sub, data, children }) {
  return (
    <section className="panel p-5" aria-label={title}>
      <h2 className="t-section">{title}</h2>
      <p className="t-caption mt-1 text-muted">{sub}</p>
      <div className="mt-4 h-64"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>{data.map((d) => <tr key={d.title}><th scope="row">{d.title}</th><td>{inr(d.revenue)}</td></tr>)}</tbody>
      </table>
    </section>
  );
}

/** Buckets non-cancelled order revenue by a key derived from each order date. */
function series(orders, buckets, keyOf) {
  const map = new Map(buckets.map((b) => [b.key, { ...b, revenue: 0, orders: 0 }]));
  orders.forEach((o) => {
    const bucket = map.get(keyOf(new Date(o.createdAt)));
    if (bucket) { bucket.revenue += o.total; bucket.orders += 1; }
  });
  return [...map.values()];
}

export default function Dashboard() {
  const s = useStore();
  const valid = s.orders.filter((o) => o.status !== 'cancelled');
  const revenue = valid.reduce((sum, o) => sum + o.total, 0);
  const pending = s.orders.filter((o) => o.status === 'pending').length;

  const now = new Date();
  const days = series(valid, Array.from({ length: 30 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29 + i);
    const label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    return { key: dayKey(d), label, title: label };
  }), dayKey);
  const months = series(valid, Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    return { key: dayKey(d).slice(0, 7), label: d.toLocaleDateString('en-IN', { month: 'short' }), title: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) };
  }), (d) => dayKey(d).slice(0, 7));

  const units = new Map();
  valid.forEach((o) => o.items.forEach((i) => units.set(i.productId, (units.get(i.productId) || 0) + i.qty)));
  const best = [...units].map(([id, qty]) => ({ product: s.products.find((p) => p.id === id), qty })).filter((b) => b.product).sort((a, b) => b.qty - a.qty).slice(0, 5);
  const low = s.products.filter((p) => !p.hidden && p.stock <= 5).sort((a, b) => a.stock - b.stock);
  const aov = valid.length ? Math.round(revenue / valid.length) : 0;
  const start = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const weeks = series(valid, Array.from({ length: 8 }, (_, i) => {
    const d = start(now); d.setDate(d.getDate() - 7 * (7 - i));
    const label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    return { key: dayKey(d), label, title: `Week of ${label}` };
  }), (d) => dayKey(start(d)));
  const joined = [...s.customers].sort((a, b) => b.joinedAt.localeCompare(a.joinedAt)).slice(0, 5);
  const todo = [
    [s.orders.filter((o) => o.status === 'pending').length, ['order', 'orders'], 'to confirm', '/admin/orders?status=pending'],
    [s.orders.filter((o) => o.request?.status === 'requested').length, ['return or cancel request', 'return or cancel requests'], 'to review', '/admin/orders?status=requests'],
    [s.reviews.filter((x) => x.status === 'pending').length, ['review', 'reviews'], 'to approve', '/admin/reviews'],
    [s.messages.length, ['contact message', 'contact messages'], '', '/admin/marketing?tab=messages'],
    [low.length, ['poster', 'posters'], 'low on stock', '/admin/inventory'],
  ].filter(([n]) => n > 0).map(([n, [one, many], rest, to]) => [n, `${n === 1 ? one : many} ${rest}`.trim(), to]);

  const stats = [
    ['Total revenue', revenue, inr, IndianRupee, '/admin/orders'],
    ['Total orders', s.orders.length, num, Receipt, '/admin/orders'],
    ['Customers', s.customers.length, num, Users, '/admin/customers'],
    ['Products', s.products.filter((p) => !p.hidden).length, num, Package, '/admin/products'],
    ['Pending orders', pending, num, Clock, '/admin/orders?status=pending'],
    ['Average order', aov, inr, ShoppingCart, '/admin/reports'],
  ];

  return (
    <>
      <AdminHead title="Dashboard" sub="Online store performance. Revenue excludes cancelled orders." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {stats.map(([label, value, format, Icon, to], i) => (
          <Link key={label} to={to} className={`panel p-4 hover:!border-ink ${i === 0 ? 'col-span-2 md:col-span-1' : ''}`}>
            <p className="flex items-center justify-between gap-2 text-sm text-muted">{label}<Icon size={16} /></p>
            <p className="mt-2 text-[1.65rem] font-bold tracking-tight"><CountUp value={value} format={format} /></p>
          </Link>
        ))}
      </div>

      {todo.length > 0 && (
        <section className="panel mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm" aria-label="Needs attention">
          <span className="font-semibold">Needs attention</span>
          {todo.map(([n, label, to]) => <Link key={label} to={to} className="link"><strong className="tnum">{n}</strong> {label}</Link>)}
        </section>
      )}

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <ChartCard title="Weekly sales" sub={`Last 8 weeks · ${inr(weeks.at(-1).revenue)} this week`} data={weeks}>
          <BarChart data={weeks} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--studio-border)" />
            <XAxis dataKey="label" {...axis} />
            <YAxis width={48} {...axis} tickFormatter={inrCr} tickCount={4} />
            <Tooltip content={<Tip />} cursor={{ fill: 'var(--studio-raised)' }} />
            <Bar dataKey="revenue" fill="var(--studio-action)" radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ChartCard>
        <ChartCard title="Sales overview" sub={`${inr(days.reduce((a, d) => a + d.revenue, 0))} in the last 30 days`} data={days}>
          <AreaChart data={days} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--studio-border)" />
            <XAxis dataKey="label" {...axis} minTickGap={28} />
            <YAxis width={48} {...axis} tickFormatter={inrCr} tickCount={4} />
            <Tooltip content={<Tip />} cursor={{ stroke: 'var(--studio-border-strong)' }} />
            <Area type="monotone" dataKey="revenue" stroke="var(--studio-action)" strokeWidth={2} fill="var(--studio-action)" fillOpacity={0.09} activeDot={{ r: 4 }} />
          </AreaChart>
        </ChartCard>
        <ChartCard title="Monthly revenue" sub="Last 12 months, current month to date" data={months}>
          <BarChart data={months} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--studio-border)" />
            <XAxis dataKey="label" {...axis} />
            <YAxis width={48} {...axis} tickFormatter={inrCr} tickCount={4} />
            <Tooltip content={<Tip />} cursor={{ fill: 'var(--studio-raised)' }} />
            <Bar dataKey="revenue" fill="var(--studio-action)" radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ChartCard>
      </div>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[3fr_2fr]">
        <section className="panel p-5">
          <div className="flex items-center justify-between"><h2 className="t-section">Recent orders</h2><Link to="/admin/orders" className="link text-sm">All orders</Link></div>
          <ul className="mt-3 divide-y divide-line">
            {s.orders.slice(0, 6).map((o) => (
              <li key={o.id}>
                <Link to={`/admin/orders/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm hover:bg-elevated">
                  <span className="min-w-36 grow"><span className="block font-semibold">{o.id} · {o.contact.name}</span><span className="t-caption text-muted">{formatDateTime(o.createdAt)}</span></span>
                  <StatusBadge status={o.status} />
                  <span className="tnum w-20 text-right font-bold">{inr(o.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <div className="space-y-4">
          <section className="panel p-5">
            <h2 className="t-section">Best-selling posters</h2>
            <p className="t-caption mt-1 text-muted">By copies ordered</p>
            <ol className="mt-3 space-y-3">
              {best.map(({ product, qty }) => (
                <li key={product.id} className="flex items-center gap-3 text-sm">
                  <span className="w-9 shrink-0"><Poster item={product} /></span>
                  <span className="grow font-semibold">{product.name}</span>
                  <span className="tnum text-muted">{qty} sold</span>
                </li>
              ))}
            </ol>
          </section>
          <section className="panel p-5">
            <div className="flex items-center justify-between"><h2 className="t-section">Recent registrations</h2><Link to="/admin/customers" className="link text-sm">All customers</Link></div>
            <ul className="mt-3 space-y-2 text-sm">
              {joined.map((c) => <li key={c.id}><Link to={`/admin/customers/${c.id}`} className="flex justify-between gap-3 hover:text-primary"><span className="font-medium">{c.name}</span><span className="text-muted">{formatDate(c.joinedAt, { year: 'numeric' })}</span></Link></li>)}
            </ul>
          </section>
          {low.length > 0 && (
            <section className="panel p-5">
              <h2 className="t-section">Low stock</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {low.slice(0, 6).map((p) => <li key={p.id} className="flex justify-between gap-3"><span>{p.name}</span><span className={p.stock ? 'font-semibold text-warning' : 'font-semibold text-danger'}>{p.stock ? `${p.stock} left` : 'Sold out'}</span></li>)}
              </ul>
              <Link to="/admin/inventory" className="link mt-3 inline-block text-sm">Update stock</Link>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
