import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { Switch } from '../../components/ui/switch';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { formatDate, inr } from '../../lib/utils';
import { setCustomerBlocked, useStore } from '../lib/db';
import { loyaltyOf } from '../lib/catalog';
import { toast } from '../components/ui';
import { ExportButtons, Tabs } from './kit';
import { StatusBadge } from '../components/order';
import { AdminHead } from './AdminApp';

export default function Customers() {
  const s = useStore();
  const { id } = useParams();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [segment, setSegment] = useState('all');

  const rows = s.customers.map((c) => {
    const orders = s.orders.filter((o) => o.customerId === c.id);
    const valid = orders.filter((o) => o.status !== 'cancelled');
    return { ...c, orders, spent: valid.reduce((a, o) => a + o.total, 0), repeat: valid.length > 1, level: loyaltyOf(s, c).level.name, points: loyaltyOf(s, c).points };
  });
  const q = query.trim().toLowerCase();
  const list = rows.filter((c) => (segment === 'all' || (segment === 'repeat' ? c.repeat : segment === 'blocked' ? c.blocked : !c.orders.length)) && `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(q)).sort((a, b) => b.spent - a.spent);
  const customer = rows.find((c) => c.id === id);

  return (
    <>
      <AdminHead title="Customers" sub={`${s.customers.length} registered customers · ${rows.filter((c) => c.repeat).length} repeat buyers`}>
        <ExportButtons name="customers" title="Customers" headers={['Name', 'Email', 'Phone', 'Joined', 'Orders', 'Spent', 'Level', 'Status']} rows={list.map((c) => [c.name, c.email, c.phone, formatDate(c.joinedAt, { year: 'numeric' }), c.orders.length, c.spent, c.level, c.blocked ? 'Paused' : 'Active'])} />
      </AdminHead>
      <Tabs value={segment} onChange={setSegment} tabs={[['all', 'All'], ['repeat', 'Repeat buyers'], ['none', 'No orders yet'], ['blocked', 'Paused']]} />
      <div className="relative mb-4">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
        <input type="search" className="field !pl-9" placeholder="Search by name, email or phone" aria-label="Search customers" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="panel overflow-hidden">
        {list.length === 0 ? <EmptyState title="No customers match" /> : (
          <div className="overflow-x-auto">
            <table className="stack-table w-full">
              <thead><tr>{['Customer', 'Phone', 'Joined', 'Orders', 'Total spent', 'Level', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id}>
                    <td className="td" data-label="Customer"><span><span className="flex items-center gap-2 font-semibold text-ink">{c.name}{c.repeat && <Badge tone="success" withDot={false}>Repeat</Badge>}{c.blocked && <Badge tone="danger" withDot={false}>Paused</Badge>}</span><span className="text-muted">{c.email}</span></span></td>
                    <td className="td" data-label="Phone">{c.phone}</td>
                    <td className="td" data-label="Joined">{formatDate(c.joinedAt, { year: 'numeric' })}</td>
                    <td className="td tnum" data-label="Orders">{c.orders.length}</td>
                    <td className="td" data-label="Total spent"><strong className="tnum text-ink">{inr(c.spent)}</strong></td>
                    <td className="td" data-label="Level">{c.level}</td>
                    <td className="td"><Button size="sm" variant="outline" className="ml-auto" onClick={() => navigate(`/admin/customers/${c.id}`)} aria-label={`View ${c.name}`}>View</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={!!customer} onClose={() => navigate('/admin/customers')} title={customer?.name || 'Customer'} size="lg">
        {customer && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[['Orders', customer.orders.length], ['Total spent', inr(customer.spent)], ['Level', customer.level], ['Points', customer.points]].map(([label, value]) => (
                <div key={label} className="rounded-[4px] bg-elevated p-3"><p className="text-muted">{label}</p><p className="tnum text-lg font-bold">{value}</p></div>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3 rounded-[4px] border border-line p-3">
              <span><span className="block font-semibold">Account active</span><span className="text-muted">Paused accounts can’t sign in. Their orders stay.</span></span>
              <Switch checked={!customer.blocked} onChange={() => { setCustomerBlocked(customer.id, !customer.blocked); toast(customer.blocked ? 'Account restored' : 'Account paused'); }} label="Account active" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><p className="eyebrow mb-1">Contact</p><p>{customer.email}</p><p>{customer.phone}</p><p className="text-muted">Joined {formatDate(customer.joinedAt, { year: 'numeric' })}</p></div>
              <div><p className="eyebrow mb-1">Saved addresses</p>{customer.addresses.length ? customer.addresses.map((a) => <p key={a.id} className="mb-1">{a.label}: {a.line}, {a.area}, {a.city} {a.pin}</p>) : <p className="text-muted">None saved</p>}</div>
            </div>
            <div>
              <p className="eyebrow mb-1">Order history</p>
              {customer.orders.length ? (
                <ul className="divide-y divide-line">
                  {customer.orders.map((o) => (
                    <li key={o.id}><Link to={`/admin/orders/${o.id}`} className="flex items-center gap-3 py-2.5 hover:bg-elevated">
                      <span className="grow"><strong>{o.id}</strong> <span className="text-muted">{formatDate(o.createdAt)}</span></span>
                      <StatusBadge status={o.status} /><span className="tnum w-20 text-right font-bold">{inr(o.total)}</span>
                    </Link></li>
                  ))}
                </ul>
              ) : <p className="text-muted">No orders yet.</p>}
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
