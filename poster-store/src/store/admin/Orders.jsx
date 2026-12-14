import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { FileText, Gift, Search } from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { Dialog } from '../../components/ui/dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { Select } from '../../components/ui/select';
import { formatDate, formatDateTime, inr } from '../../lib/utils';
import { resolveRequest, setOrderStatus, updateShipping, useStore } from '../lib/db';
import { COURIERS, ORDER_STATUSES, PAYMENT_STATUS, STATUS_META, paymentLabel } from '../lib/orders';
import { WRAPS, materialOf } from '../lib/pricing';
import { StatusBadge, Timeline, printInvoice } from '../components/order';
import { Field, Poster, Totals, lineArt, toast, totalsOf } from '../components/ui';
import { ExportButtons } from './kit';
import { AdminHead } from './AdminApp';

const Payment = ({ status }) => <Badge tone={PAYMENT_STATUS[status].tone}>{PAYMENT_STATUS[status].label}</Badge>;

function ShippingForm({ order }) {
  const ship = order.shipping || {};
  const [form, setForm] = useState({ courier: ship.courier || COURIERS[0], tracking: ship.tracking || '', eta: (ship.eta || '').slice(0, 10) });
  const save = (e) => {
    e.preventDefault();
    updateShipping(order.id, { ...form, tracking: form.tracking.trim(), eta: form.eta ? new Date(`${form.eta}T12:00:00`).toISOString() : '' });
    toast('Shipping details saved');
  };
  return (
    <form onSubmit={save} className="rounded-[4px] border border-line p-4" noValidate>
      <p className="eyebrow mb-3">Shipping</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field as="select" label="Courier" value={form.courier} onChange={(e) => setForm({ ...form, courier: e.target.value })}>{COURIERS.map((c) => <option key={c}>{c}</option>)}</Field>
        <Field label="Tracking number" value={form.tracking} onChange={(e) => setForm({ ...form, tracking: e.target.value })} />
        <Field label="Estimated delivery" type="date" value={form.eta} onChange={(e) => setForm({ ...form, eta: e.target.value })} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-3"><p className="t-caption text-muted">Demo couriers. No courier API is connected.</p><Button type="submit" size="sm" variant="outline">Save shipping</Button></div>
    </form>
  );
}

function OrderDetail({ order, onStatus }) {
  const s = useStore();
  const account = s.customers.find((c) => c.id === order.customerId);
  const [status, setStatus] = useState(order.status);
  const locked = order.status === 'cancelled';
  return (
    <div className="space-y-5 text-sm">
      <div className="rounded-[4px] bg-elevated p-4">
        <label htmlFor="order-status" className="label">Order status</label>
        <div className="flex gap-2">
          <Select className="grow" id="order-status" value={status} disabled={locked} onChange={(e) => setStatus(e.target.value)}>
            {ORDER_STATUSES.map((x) => <option key={x} value={x}>{STATUS_META[x].label}</option>)}
          </Select>
          <Button className="!h-11" disabled={locked || status === order.status} onClick={() => onStatus(status, () => setStatus(order.status))}>Update</Button>
        </div>
        <p className="t-caption mt-2 text-muted">{locked ? 'Cancelled orders can’t be reopened.' : 'The customer sees this change straight away.'}</p>
      </div>

      {order.request && (
        <div className="rounded-[4px] border border-warning/40 bg-warning-soft p-4">
          <p className="font-semibold">{order.request.type === 'return' ? 'Return' : 'Cancellation'} request · {order.request.status}</p>
          <p className="mt-1 text-ink-2">“{order.request.reason}” · {formatDateTime(order.request.at)}</p>
          {order.request.status === 'requested' && (
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={() => { const r = resolveRequest(order.id, true); toast(r.ok ? 'Request approved' : r.error, r.ok ? 'success' : 'info'); }}>Approve{order.request.type === 'return' ? ' and refund (demo)' : ''}</Button>
              <Button size="sm" variant="outline" onClick={() => { resolveRequest(order.id, false); toast('Request declined'); }}>Decline</Button>
            </div>
          )}
        </div>
      )}
      {!locked && <ShippingForm order={order} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="eyebrow mb-1">Customer</p>
          <p className="font-semibold">{order.contact.name}</p>
          <p><a className="hover:underline" href={`mailto:${order.contact.email}`}>{order.contact.email}</a></p>
          <p><a className="hover:underline" href={`tel:+91${order.contact.phone.slice(-10)}`}>{order.contact.phone}</a></p>
          {account ? <Link className="link" to={`/admin/customers/${account.id}`}>View customer</Link> : <p className="text-muted">Guest checkout</p>}
        </div>
        <div>
          <p className="eyebrow mb-1">Ship to</p>
          <p>{order.address.line}<br />{order.address.area}<br />{order.address.city}, {order.address.state} {order.address.pin}</p>
        </div>
        <div>
          <p className="eyebrow mb-1">Payment</p>
          <p>{paymentLabel(order.paymentMethod)}</p>
          <Payment status={order.paymentStatus} />
        </div>
        <div><p className="eyebrow mb-1">Placed</p><p>{formatDateTime(order.createdAt)}</p></div>
      </div>

      <ul className="divide-y divide-line border-y border-line">
        {order.items.map((i, n) => (
          <li key={n} className="flex items-center gap-3 py-3">
            <span className="w-11 shrink-0"><Poster item={lineArt(s, i)} /></span>
            <span className="grow"><span className="block font-semibold">{i.name}</span><span className="text-muted">{i.size} · {materialOf(i.material).label} · {i.qty} × {inr(i.unit)}</span>{i.custom && <span className="block font-medium">Details: {i.custom}</span>}{i.design && <span className="block font-medium">Custom design: “{i.design.text}”{i.design.sub && ` / ${i.design.sub}`}{i.design.image ? ' · photo attached' : ''}</span>}</span>
            <span className="tnum font-semibold">{inr(i.unit * i.qty)}</span>
          </li>
        ))}
      </ul>
      {(order.wrap || order.giftMessage) && <p className="flex items-start gap-2 rounded-[4px] bg-elevated p-3"><Gift size={15} className="mt-0.5 shrink-0" /><span><strong>Gift:</strong> {WRAPS.find((w) => w.id === order.wrap)?.label || 'No wrap'}{order.giftMessage && ` · Card: “${order.giftMessage}”`}</span></p>}
      <Totals {...totalsOf(order)} />
      <Button variant="outline" size="sm" onClick={() => printInvoice(order, s.settings)}><FileText size={15} />Invoice (PDF)</Button>
      <div><p className="eyebrow mb-3">History</p><Timeline order={order} /></div>
    </div>
  );
}

export default function Orders() {
  const s = useStore();
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [cancel, setCancel] = useState(null);
  const filter = params.get('status') || '';
  const order = s.orders.find((o) => o.id === id);
  const q = query.trim().toLowerCase();
  const list = s.orders.filter((o) => (!filter || (filter === 'requests' ? o.request?.status === 'requested' : o.status === filter)) && (!q || `${o.id} ${o.contact.name} ${o.contact.email} ${o.contact.phone}`.toLowerCase().includes(q)));

  const apply = (status) => {
    const result = setOrderStatus(id, status);
    toast(result.ok ? `${id} marked ${STATUS_META[status].label.toLowerCase()}` : result.error, result.ok ? 'success' : 'info');
  };
  const onStatus = (status, revert) => (status === 'cancelled' ? setCancel({ revert }) : apply(status));
  const close = () => navigate({ pathname: '/admin/orders', search: params.toString() });

  return (
    <>
      <AdminHead title="Orders" sub={`${s.orders.length} online orders`}>
        <ExportButtons name="orders" title="Orders" headers={['Order', 'Date', 'Customer', 'Email', 'City', 'Items', 'Total', 'Payment', 'Status', 'Tracking']}
          rows={list.map((o) => [o.id, formatDate(o.createdAt, { year: 'numeric' }), o.contact.name, o.contact.email, o.address.city, o.items.reduce((a, i) => a + i.qty, 0), o.total, paymentLabel(o.paymentMethod), STATUS_META[o.status].label, o.shipping?.tracking || ''])} />
      </AdminHead>
      <div className="relative mb-3">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
        <input type="search" className="field !pl-9" placeholder="Search by order number, name, email or phone" aria-label="Search orders" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by status">
        {['', ...ORDER_STATUSES, 'requests'].map((x) => (
          <button type="button" key={x || 'all'} className={`chip shrink-0 cursor-pointer ${filter === x ? 'chip-active' : ''}`} aria-pressed={filter === x} onClick={() => setParams(x ? { status: x } : {}, { replace: true })}>
            {x === 'requests' ? 'Return and cancel requests' : x ? STATUS_META[x].label : 'All'} <span className="tnum opacity-70">{x === 'requests' ? s.orders.filter((o) => o.request?.status === 'requested').length : x ? s.orders.filter((o) => o.status === x).length : s.orders.length}</span>
          </button>
        ))}
      </div>

      <div className="panel overflow-hidden">
        {list.length === 0 ? <EmptyState title="No orders match" sub="Try another status or search term." /> : (
          <div className="overflow-x-auto">
            <table className="stack-table w-full">
              <thead><tr>{['Order', 'Customer', 'Date', 'Total', 'Payment', 'Status', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
              <tbody>
                {list.map((o) => (
                  <tr key={o.id}>
                    <td className="td" data-label="Order"><strong className="text-ink">{o.id}</strong></td>
                    <td className="td" data-label="Customer">{o.contact.name}</td>
                    <td className="td" data-label="Date">{formatDateTime(o.createdAt)}</td>
                    <td className="td" data-label="Total"><strong className="tnum text-ink">{inr(o.total)}</strong></td>
                    <td className="td" data-label="Payment"><Payment status={o.paymentStatus} /></td>
                    <td className="td" data-label="Status"><span className="flex flex-wrap items-center gap-1.5"><StatusBadge status={o.status} />{o.request?.status === 'requested' && <Badge tone="warning">{o.request.type} request</Badge>}</span></td>
                    <td className="td text-right"><Button size="sm" variant="outline" className="ml-auto" onClick={() => navigate({ pathname: `/admin/orders/${o.id}`, search: params.toString() })} aria-label={`View order ${o.id}`}>View</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={!!order} onClose={close} title={order ? `Order ${order.id}` : 'Order'} size="lg">
        {order && <OrderDetail key={`${order.id}-${order.status}-${order.request?.status}`} order={order} onStatus={onStatus} />}
      </Dialog>
      <ConfirmDialog open={!!cancel} onCancel={() => { cancel.revert(); setCancel(null); }} onConfirm={() => { apply('cancelled'); setCancel(null); }} title="Cancel this order?" message="Stock is returned and any demo payment is marked refunded. This can’t be undone." confirmLabel="Cancel order" cancelLabel="Keep order" />
    </>
  );
}
